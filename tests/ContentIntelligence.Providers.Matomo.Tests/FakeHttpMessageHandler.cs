namespace ContentIntelligence.Providers.Matomo.Tests;

/// <summary>
/// Records every request and answers from a queue of canned responses, so
/// tests can simulate "fails twice, then succeeds" for the Polly retry path
/// without a real Matomo server. Set <see cref="Respond"/> instead to answer by request body,
/// for code that sends several requests at once.
/// </summary>
internal sealed class FakeHttpMessageHandler(params HttpResponseMessage[] responses) : HttpMessageHandler
{
    private int _callCount;
    public List<RecordedRequest> Requests { get; } = [];
    public Func<string?, HttpResponseMessage>? Respond { get; init; }

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        // The caller disposes the request (and its content) right after this
        // returns, so the body must be read into memory now, not lazily.
        var body = request.Content is null ? null : await request.Content.ReadAsStringAsync(cancellationToken);
        lock (Requests)
            Requests.Add(new RecordedRequest(request.RequestUri!, body));
        if (Respond is not null)
            return Respond(body);

        var response = responses[Math.Min(_callCount, responses.Length - 1)];
        _callCount++;
        return response;
    }
}

internal sealed record RecordedRequest(Uri RequestUri, string? Body);
