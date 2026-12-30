using System.Security.Claims;
using Microsoft.Extensions.Options;

namespace ContentIntelligence.Cms.Optimizely.Mark.Tests;

/// <summary>US-1372: each editor's tool calls per minute are limited, to protect Matomo.</summary>
public class MarkCallLimitTests
{
    private sealed class Clock : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = new(2026, 12, 30, 10, 0, 0, TimeSpan.Zero);
        public override DateTimeOffset GetUtcNow() => Now;
    }

    private readonly Clock clock = new();

    private MarkCallLimit Limit(int perMinute) =>
        new(Options.Create(new MarkToolOptions { CallsPerMinute = perMinute }), clock);

    [Fact]
    public void An_editor_gets_the_set_number_of_calls_in_a_minute_then_is_told_when_to_try_again()
    {
        var limit = Limit(3);

        Assert.True(limit.TryCall("anna", out _));
        clock.Now = clock.Now.AddSeconds(20);
        Assert.True(limit.TryCall("anna", out _));
        Assert.True(limit.TryCall("anna", out _));
        Assert.False(limit.TryCall("anna", out var retryAfter));
        Assert.Equal(TimeSpan.FromSeconds(40), retryAfter);
    }

    [Fact]
    public void The_window_slides_so_a_call_frees_up_a_minute_after_it_was_made()
    {
        var limit = Limit(2);
        Assert.True(limit.TryCall("anna", out _));
        clock.Now = clock.Now.AddSeconds(30);
        Assert.True(limit.TryCall("anna", out _));
        Assert.False(limit.TryCall("anna", out _));

        clock.Now = clock.Now.AddSeconds(30);
        Assert.True(limit.TryCall("anna", out _));
        Assert.False(limit.TryCall("anna", out _));
    }

    [Fact]
    public void Editors_are_counted_separately()
    {
        var limit = Limit(1);

        Assert.True(limit.TryCall("anna", out _));
        Assert.False(limit.TryCall("anna", out _));
        Assert.True(limit.TryCall("bo", out _));
    }

    [Fact]
    public void A_refused_call_doesnt_count()
    {
        var limit = Limit(1);
        Assert.True(limit.TryCall("anna", out _));
        for (var i = 0; i < 5; i++)
            Assert.False(limit.TryCall("anna", out _));

        clock.Now = clock.Now.AddMinutes(1);
        Assert.True(limit.TryCall("anna", out _));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void Zero_or_less_turns_the_limit_off(int perMinute)
    {
        var limit = Limit(perMinute);

        for (var i = 0; i < 500; i++)
            Assert.True(limit.TryCall("anna", out _));
    }

    [Fact]
    public void The_default_is_60_calls_a_minute() => Assert.Equal(60, new MarkToolOptions().CallsPerMinute);

    [Fact]
    public void Calls_are_counted_by_the_opti_id_user_id_else_their_name()
    {
        var byId = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, "id-1"), new Claim(ClaimTypes.Name, "Anna")], "OptiID"));
        var bySub = new ClaimsPrincipal(new ClaimsIdentity([new Claim("sub", "sub-1")], "OptiID"));
        var byName = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.Name, "Anna")], "OptiID"));

        Assert.Equal("id-1", MarkCaller.UserKey(byId));
        Assert.Equal("sub-1", MarkCaller.UserKey(bySub));
        Assert.Equal("Anna", MarkCaller.UserKey(byName));
    }

    [Fact]
    public void The_answer_over_the_limit_gives_whole_seconds_at_least_one()
    {
        Assert.EndsWith("Try again in 13 seconds.", MarkCaller.TooManyCalls(TimeSpan.FromSeconds(12.2)));
        Assert.EndsWith("Try again in 1 second.", MarkCaller.TooManyCalls(TimeSpan.FromMilliseconds(10)));
    }
}
