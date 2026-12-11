using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Logging.Abstractions;
using PhoneBox.Agent;
using Xunit;

/// <summary>Govee LAN API: the command messages, the address check and reading scan / devStatus answers (no network).</summary>
public sealed class GoveeLanTests
{
    private static JsonElement Msg(byte[]? bytes) => JsonDocument.Parse(bytes!).RootElement.GetProperty("msg");

    [Fact]
    public void Turn_brightness_colour_and_white_build_the_lan_api_messages()
    {
        var on = Msg(GoveeLan.BuildCommand("turn", "on", out _));
        Assert.Equal("turn", on.GetProperty("cmd").GetString());
        Assert.Equal(1, on.GetProperty("data").GetProperty("value").GetInt32());
        Assert.Equal(0, Msg(GoveeLan.BuildCommand("turn", "off", out _)).GetProperty("data").GetProperty("value").GetInt32());
        Assert.Equal(55, Msg(GoveeLan.BuildCommand("brightness", "55", out _)).GetProperty("data").GetProperty("value").GetInt32());
        var c = Msg(GoveeLan.BuildCommand("color", "#00b4ff", out _));
        Assert.Equal("colorwc", c.GetProperty("cmd").GetString());
        Assert.Equal(180, c.GetProperty("data").GetProperty("color").GetProperty("g").GetInt32());
        Assert.Equal(0, c.GetProperty("data").GetProperty("colorTemInKelvin").GetInt32());
        var k = Msg(GoveeLan.BuildCommand("kelvin", "2700", out _));
        Assert.Equal(2700, k.GetProperty("data").GetProperty("colorTemInKelvin").GetInt32());
    }

    [Theory]
    [InlineData("turn", "maybe")]
    [InlineData("brightness", "0")]
    [InlineData("brightness", "101")]
    [InlineData("color", "red")]
    [InlineData("kelvin", "100")]
    [InlineData("reboot", "")]
    public void Bad_commands_are_refused(string cmd, string value)
    {
        Assert.Null(GoveeLan.BuildCommand(cmd, value, out var problem));
        Assert.False(string.IsNullOrEmpty(problem));
    }

    [Theory]
    [InlineData("192.168.178.50", true)]
    [InlineData("10.0.0.7", true)]
    [InlineData("172.20.1.2", true)]
    [InlineData("8.8.8.8", false)]
    [InlineData("192.168.1.255", false)]
    [InlineData("239.255.255.250", false)]
    [InlineData("192.168.1", false)]
    [InlineData("fe80::1", false)]
    public void Commands_only_go_to_private_ipv4_hosts(string ip, bool ok) => Assert.Equal(ok, GoveeLan.TryLanAddress(ip, out _));

    [Fact]
    public void A_scan_answer_adds_the_light_and_dev_status_fills_its_state()
    {
        using var govee = new GoveeLan(NullLogger<GoveeLan>.Instance);
        var from = IPAddress.Parse("192.168.178.50");
        govee.Receive(from, Encoding.UTF8.GetBytes("{\"msg\":{\"cmd\":\"scan\",\"data\":{\"ip\":\"192.168.178.50\",\"device\":\"AA:BB:CC\",\"sku\":\"H6056\"}}}"));
        govee.Receive(from, Encoding.UTF8.GetBytes("{\"msg\":{\"cmd\":\"devStatus\",\"data\":{\"onOff\":1,\"brightness\":64,\"color\":{\"r\":255,\"g\":100,\"b\":0},\"colorTemInKelvin\":0}}}"));
        var l = Assert.Single(govee.Known);
        Assert.Equal("H6056", l.Sku);
        Assert.True(l.On);
        Assert.Equal(64, l.Brightness);
        Assert.Equal([255, 100, 0], l.Color);
    }

    [Fact]
    public void Garbage_and_public_senders_are_ignored()
    {
        using var govee = new GoveeLan(NullLogger<GoveeLan>.Instance);
        govee.Receive(IPAddress.Parse("192.168.1.9"), Encoding.UTF8.GetBytes("not json"));
        govee.Receive(IPAddress.Parse("8.8.8.8"), Encoding.UTF8.GetBytes("{\"msg\":{\"cmd\":\"devStatus\",\"data\":{\"onOff\":1}}}"));
        Assert.Empty(govee.Known);
    }

    [Fact]
    public void The_scan_leaves_from_every_private_adapter_once()
    {
        var wifi = IPAddress.Parse("192.168.178.73");
        var ethernet = IPAddress.Parse("192.168.178.88");
        var sources = GoveeLan.ScanSources([wifi, ethernet, IPAddress.Parse("192.168.178.73"), IPAddress.Parse("100.64.0.5")]);
        Assert.Equal([wifi, ethernet], sources);
    }
}
