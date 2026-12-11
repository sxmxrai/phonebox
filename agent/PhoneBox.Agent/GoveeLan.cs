using System.Collections.Concurrent;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace PhoneBox.Agent;

/// <summary>
/// Govee lights on the local network through Govee's LAN API (the Govee widget). No cloud, no account: the agent sends a
/// "scan" to the multicast group 239.255.255.250:4001, each light with "LAN Control" switched on in the Govee app answers
/// on port 4002, and commands go to the light's own address on port 4003 as small JSON messages
/// (turn, brightness, colorwc, devStatus). The agent only scans and asks for status while a widget is reading
/// (<see cref="Snapshot"/>), so nothing is sent on the network when no panel shows a Govee widget.
/// Commands only go to a light that answered a scan, or to a private IPv4 address the widget names (when multicast does
/// not reach the light), and only to port 4003.
/// </summary>
public sealed class GoveeLan(ILogger<GoveeLan> log) : IDisposable
{
    public const int ScanPort = 4001, ListenPort = 4002, CommandPort = 4003;
    private static readonly IPAddress Multicast = IPAddress.Parse("239.255.255.250");
    private static readonly TimeSpan ScanEvery = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan StatusEvery = TimeSpan.FromSeconds(2.5);
    private static readonly TimeSpan Forget = TimeSpan.FromMinutes(5);
    private const int MaxDevices = 32;

    public sealed class Light
    {
        public string Ip { get; init; } = "";
        public string Sku { get; set; } = "";
        public string Device { get; set; } = "";
        public bool? On { get; set; }
        public int? Brightness { get; set; }
        public int[]? Color { get; set; }
        public int? Kelvin { get; set; }
        public DateTime SeenUtc { get; set; }
        public DateTime StatusUtc { get; set; }
    }

    private readonly ConcurrentDictionary<string, Light> lights = new();
    private readonly object gate = new();
    private UdpClient? socket;
    private string? error;
    private DateTime lastScan, lastStatus;
    private CancellationTokenSource? cts;

    /// <summary>The lights known now, without asking the network (for the tests).</summary>
    public IReadOnlyList<Light> Known => lights.Values.OrderBy(l => l.Ip, StringComparer.Ordinal).ToList();

    /// <summary>The lights found so far (and asks for news when the last scan or status is old).</summary>
    public object Snapshot(string? extraIp = null)
    {
        EnsureSocket();
        var now = DateTime.UtcNow;
        if (socket != null)
        {
            if (now - lastScan > ScanEvery || lights.IsEmpty && now - lastScan > TimeSpan.FromSeconds(5))
            {
                lastScan = now;
                Scan();
            }
            if (TryLanAddress(extraIp, out var extra) && !lights.ContainsKey(extra.ToString()))
                lights.TryAdd(extra.ToString(), new Light { Ip = extra.ToString(), SeenUtc = now });
            if (now - lastStatus > StatusEvery)
            {
                lastStatus = now;
                foreach (var l in lights.Values) Send(IPAddress.Parse(l.Ip), CommandPort, StatusMessage);
            }
        }
        foreach (var (ip, l) in lights)
            if (now - Max(l.SeenUtc, l.StatusUtc) > Forget) lights.TryRemove(ip, out _);
        return new
        {
            error,
            lights = lights.Values.OrderBy(l => l.Ip, StringComparer.Ordinal).Select(l => new
            {
                ip = l.Ip, sku = l.Sku, device = l.Device, on = l.On, brightness = l.Brightness,
                color = l.Color, kelvin = l.Kelvin,
                online = l.StatusUtc != default && now - l.StatusUtc < TimeSpan.FromSeconds(15),
            }),
        };
    }

    /// <summary>Runs a widget's command on one light. Returns an error message, or null.</summary>
    public string? Command(string ip, string cmd, string? value)
    {
        if (!TryLanAddress(ip, out var addr)) return "not a light on this network";
        var msg = BuildCommand(cmd, value, out var problem);
        if (msg == null) return problem;
        EnsureSocket();
        if (socket == null) return error ?? "the Govee connection is not open";
        log.LogInformation("Govee: {Cmd} {Value} -> {Ip}", cmd, value, addr);
        Send(addr, CommandPort, msg);
        // the light answers no command, so update what the widget shows and ask for the real state a moment later
        var l = lights.GetOrAdd(addr.ToString(), k => new Light { Ip = k, SeenUtc = DateTime.UtcNow });
        Apply(l, cmd, value);
        _ = Task.Delay(400).ContinueWith(_ => Send(addr, CommandPort, StatusMessage));
        return null;
    }

    public static readonly byte[] ScanMessage = Encoding.UTF8.GetBytes("{\"msg\":{\"cmd\":\"scan\",\"data\":{\"account_topic\":\"reserve\"}}}");
    public static readonly byte[] StatusMessage = Encoding.UTF8.GetBytes("{\"msg\":{\"cmd\":\"devStatus\",\"data\":{}}}");

    /// <summary>turn (on / off), brightness (1–100), color (RRGGBB), kelvin (2000–9000). Null with a problem when invalid.</summary>
    public static byte[]? BuildCommand(string cmd, string? value, out string? problem)
    {
        problem = null;
        value = (value ?? "").Trim();
        JsonObject data;
        switch (cmd)
        {
            case "turn":
                if (value is not ("on" or "off" or "1" or "0")) { problem = "use on or off"; return null; }
                data = new JsonObject { ["value"] = value is "on" or "1" ? 1 : 0 };
                break;
            case "brightness":
                if (!int.TryParse(value, out var b) || b < 1 || b > 100) { problem = "brightness is 1 to 100"; return null; }
                data = new JsonObject { ["value"] = b };
                break;
            case "color":
                if (!TryParseColor(value, out var rgb)) { problem = "colour is RRGGBB"; return null; }
                data = new JsonObject { ["color"] = new JsonObject { ["r"] = rgb[0], ["g"] = rgb[1], ["b"] = rgb[2] }, ["colorTemInKelvin"] = 0 };
                cmd = "colorwc";
                break;
            case "kelvin":
                if (!int.TryParse(value, out var k) || k < 2000 || k > 9000) { problem = "white is 2000 to 9000 K"; return null; }
                data = new JsonObject { ["color"] = new JsonObject { ["r"] = 0, ["g"] = 0, ["b"] = 0 }, ["colorTemInKelvin"] = k };
                cmd = "colorwc";
                break;
            default:
                problem = "unknown command"; return null;
        }
        var msg = new JsonObject { ["msg"] = new JsonObject { ["cmd"] = cmd, ["data"] = data } };
        return Encoding.UTF8.GetBytes(msg.ToJsonString());
    }

    public static bool TryParseColor(string? text, out int[] rgb)
    {
        rgb = [];
        var hex = (text ?? "").Trim().TrimStart('#');
        if (hex.Length != 6) return false;
        try { var b = Convert.FromHexString(hex); rgb = [b[0], b[1], b[2]]; return true; }
        catch (FormatException) { return false; }
    }

    /// <summary>A private IPv4 address (10/8, 172.16/12, 192.168/16): commands never leave the local network.</summary>
    public static bool TryLanAddress(string? text, out IPAddress ip)
    {
        ip = IPAddress.None;
        var s = (text ?? "").Trim();
        if (s.Count(c => c == '.') != 3 || !IPAddress.TryParse(s, out var a) || a.AddressFamily != AddressFamily.InterNetwork) return false;
        var b = a.GetAddressBytes();
        if (!(b[0] == 10 || (b[0] == 172 && b[1] is >= 16 and <= 31) || (b[0] == 192 && b[1] == 168))) return false;
        if (b[3] is 0 or 255) return false;
        ip = a;
        return true;
    }

    /// <summary>Reads one answer (scan or devStatus) into the list. Public for the tests.</summary>
    public void Receive(IPAddress from, byte[] bytes)
    {
        try
        {
            var root = JsonNode.Parse(bytes)?["msg"];
            var cmd = root?["cmd"]?.GetValue<string>();
            var data = root?["data"];
            if (data == null) return;
            var now = DateTime.UtcNow;
            if (cmd == "scan")
            {
                var ipText = data["ip"]?.GetValue<string>();
                if (!TryLanAddress(ipText, out var ip)) ip = from;
                if (!TryLanAddress(ip.ToString(), out _)) return;
                if (!lights.ContainsKey(ip.ToString()) && lights.Count >= MaxDevices) return;
                var l = lights.GetOrAdd(ip.ToString(), k => new Light { Ip = k });
                l.Sku = Clip(data["sku"]?.GetValue<string>());
                l.Device = Clip(data["device"]?.GetValue<string>());
                l.SeenUtc = now;
                if (l.StatusUtc == default) Send(ip, CommandPort, StatusMessage);
            }
            else if (cmd == "devStatus")
            {
                var key = from.ToString();
                if (!TryLanAddress(key, out _)) return;
                if (!lights.ContainsKey(key) && lights.Count >= MaxDevices) return;
                var l = lights.GetOrAdd(key, k => new Light { Ip = k, SeenUtc = now });
                l.On = Int(data["onOff"]) is { } o ? o != 0 : l.On;
                l.Brightness = Int(data["brightness"]) ?? l.Brightness;
                if (data["color"] is JsonObject c && Int(c["r"]) is { } r && Int(c["g"]) is { } g && Int(c["b"]) is { } bl)
                    l.Color = [Math.Clamp(r, 0, 255), Math.Clamp(g, 0, 255), Math.Clamp(bl, 0, 255)];
                l.Kelvin = Int(data["colorTemInKelvin"]) ?? l.Kelvin;
                l.StatusUtc = now;
            }
        }
        catch (Exception e) when (e is JsonException or InvalidOperationException or FormatException) { }
    }

    private static void Apply(Light l, string cmd, string? value)
    {
        value = (value ?? "").Trim();
        switch (cmd)
        {
            case "turn": l.On = value is "on" or "1"; break;
            case "brightness" when int.TryParse(value, out var b): l.Brightness = b; l.On = true; break;
            case "color" when TryParseColor(value, out var rgb): l.Color = rgb; l.Kelvin = 0; l.On = true; break;
            case "kelvin" when int.TryParse(value, out var k): l.Kelvin = k; l.On = true; break;
        }
    }

    private static int? Int(JsonNode? n)
    {
        if (n is not JsonValue v) return null;
        if (v.TryGetValue<int>(out var i)) return i;
        if (v.TryGetValue<double>(out var d)) return (int)Math.Round(d);
        return null;
    }

    private static string Clip(string? s) => (s ?? "").Length > 64 ? s![..64] : s ?? "";
    private static DateTime Max(DateTime a, DateTime b) => a > b ? a : b;

    private void EnsureSocket()
    {
        lock (gate)
        {
            if (socket != null || error != null && DateTime.UtcNow - lastScan < TimeSpan.FromSeconds(30)) return;
            try
            {
                var s = new Socket(AddressFamily.InterNetwork, SocketType.Dgram, ProtocolType.Udp);
                // Home Assistant's Govee integration or another tool may listen on 4002 too
                s.SetSocketOption(SocketOptionLevel.Socket, SocketOptionName.ReuseAddress, true);
                s.Bind(new IPEndPoint(IPAddress.Any, ListenPort));
                s.SetSocketOption(SocketOptionLevel.IP, SocketOptionName.MulticastTimeToLive, 2);
                socket = new UdpClient { Client = s };
                error = null;
                cts = new CancellationTokenSource();
                _ = ReadLoop(socket, cts.Token);
            }
            catch (SocketException e)
            {
                error = $"port {ListenPort} is busy or blocked ({e.SocketErrorCode})";
                lastScan = DateTime.UtcNow;
                log.LogWarning("Govee: cannot listen on UDP {Port}: {Error}", ListenPort, e.SocketErrorCode);
            }
        }
    }

    private async Task ReadLoop(UdpClient udp, CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try
            {
                var r = await udp.ReceiveAsync(ct);
                if (r.Buffer.Length <= 4096) Receive(r.RemoteEndPoint.Address, r.Buffer);
            }
            catch (OperationCanceledException) { return; }
            catch (ObjectDisposedException) { return; }
            catch (SocketException) { await Task.Delay(500, ct).ContinueWith(_ => { }); }
        }
    }

    /// <summary>
    /// The scan leaves once from every LAN adapter: a computer on the same network twice (Wi-Fi and a USB / Thunderbolt
    /// Ethernet adapter) would otherwise send it only from the adapter of the default route, where the lights may not hear it.
    /// </summary>
    private void Scan()
    {
        var sources = ScanSources(WakeOnLan.EligibleNics().Select(n => n.Address));
        if (socket == null) return;
        if (sources.Count == 0) { Send(Multicast, ScanPort, ScanMessage); return; }
        foreach (var from in sources)
        {
            try
            {
                socket.Client.SetSocketOption(SocketOptionLevel.IP, SocketOptionName.MulticastInterface, from.GetAddressBytes());
                Send(Multicast, ScanPort, ScanMessage);
            }
            catch (SocketException e) { log.LogDebug("Govee: scan from {Ip} failed: {Error}", from, e.SocketErrorCode); }
        }
    }

    /// <summary>The private IPv4 addresses to scan from, each once. Public for the tests.</summary>
    public static IReadOnlyList<IPAddress> ScanSources(IEnumerable<IPAddress> addresses) =>
        addresses.Where(a => TryLanAddress(a.ToString(), out _)).Distinct().ToList();

    private void Send(IPAddress to, int port, byte[] msg)
    {
        try { socket?.Send(msg, msg.Length, new IPEndPoint(to, port)); }
        catch (Exception e) when (e is SocketException or ObjectDisposedException) { log.LogDebug("Govee: send to {Ip} failed: {Error}", to, e.Message); }
    }

    public void Dispose()
    {
        cts?.Cancel();
        socket?.Dispose();
    }
}
