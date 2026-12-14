namespace ContentIntelligence.Core;

/// <summary>
/// The analytics service answered, but with an error (e.g. an invalid token or site ID). Its
/// <see cref="Exception.Message"/> is shown to backoffice users, so it must never contain hosts,
/// tokens or other internals (US-1349). Any other exception is shown as a generic text and only
/// its details are logged.
/// </summary>
public class AnalyticsProviderException(string message, Exception? innerException = null) : Exception(message, innerException);
