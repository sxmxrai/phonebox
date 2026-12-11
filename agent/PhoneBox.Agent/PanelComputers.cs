using System.Collections.Concurrent;

namespace PhoneBox.Agent;

/// <summary>
/// The names of the computers the phones are paired with, as their panels report them (with the battery report). The
/// widget editor offers them for a computer widget's "computer" option, so a panel can show the values of several
/// computers at once. Kept in memory only: a panel reports again within a minute after the agent starts.
/// </summary>
public static class PanelComputers
{
    private const int MaxNames = 24;
    private static readonly ConcurrentDictionary<string, long> Seen = new(StringComparer.OrdinalIgnoreCase);

    public static void Report(IEnumerable<string> names)
    {
        var now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        foreach (var raw in names.Take(MaxNames))
        {
            var name = Clean(raw);
            if (name is not null) Seen[name] = now;
        }
        // the oldest go first once there are too many (a phone paired with many computers over time)
        foreach (var old in Seen.OrderByDescending(e => e.Value).Skip(MaxNames).Select(e => e.Key).ToList()) Seen.TryRemove(old, out _);
    }

    public static IReadOnlyList<string> Names() =>
        Seen.Keys.Where(n => !string.Equals(n, Environment.MachineName, StringComparison.OrdinalIgnoreCase))
            .Order(StringComparer.OrdinalIgnoreCase).ToList();

    /// <summary>A printable name of at most 64 characters, or null.</summary>
    internal static string? Clean(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var name = new string(raw.Trim().Where(c => !char.IsControl(c)).Take(64).ToArray());
        return name.Length == 0 ? null : name;
    }
}
