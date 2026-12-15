namespace ContentIntelligence.Core;

/// <summary>
/// The analytics service ran out of time building a report (US-1382): Matomo builds reports over
/// a range on request unless they are processed by cron, and on a busy site that can pass PHP's
/// time limit. Retrying doesn't help, so the API answers at once with its own error code and this
/// message, which says what to try.
/// </summary>
public sealed class AnalyticsTimeLimitException(Exception? innerException = null)
    : AnalyticsProviderException(UserMessage, innerException)
{
    /// <summary>Shown to backoffice users; no host, token or other internals (US-1349).</summary>
    public const string UserMessage =
        "Matomo took too long to build this report. Try a shorter period, or ask your Matomo administrator to process reports by cron.";

    /// <summary>The <c>code</c> in the API's 503 answer, which the dashboard recognises.</summary>
    public const string Code = "matomoTimeLimit";
}
