namespace ContentIntelligence.Providers.Matomo;

/// <summary>
/// Thrown for non-transient Matomo API failures (bad token, bad site ID) -
/// distinct from transient HTTP failures, which the resilience handler retries before this
/// is ever reached.
/// </summary>
public sealed class MatomoApiException(string message, Exception? innerException = null) : Exception(message, innerException);
