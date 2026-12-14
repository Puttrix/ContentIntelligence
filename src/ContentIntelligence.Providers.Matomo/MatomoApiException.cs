using ContentIntelligence.Core;

namespace ContentIntelligence.Providers.Matomo;

/// <summary>
/// Thrown for non-transient Matomo API failures (bad token, bad site ID) -
/// distinct from transient HTTP failures, which the resilience handler retries before this
/// is ever reached. Its message is shown to backoffice users (US-1349), so it carries Matomo's
/// own error text, never the Matomo address or token.
/// </summary>
public sealed class MatomoApiException(string message, Exception? innerException = null)
    : AnalyticsProviderException(message, innerException);
