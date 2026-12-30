// Install-test scaffolding for the Umbraco AI add-on (US-1365 to US-1368), not package code: a chat model
// that needs no LLM. Its first turn asks for a tool: the offered tool the question names, else the one the
// question's wording points to (the readme's starter prompts), else the one in the connection's settings.
// The arguments are the JSON object after "args:" in the question, else none. Its second turn repeats that tool's answer. It writes the tools it was offered, the
// agent's instructions and the answers to the site's log, so the test can check them.
using System.Runtime.CompilerServices;
using System.Text.Json;
using Microsoft.Extensions.AI;
using Umbraco.AI.Core.EditableModels;
using Umbraco.AI.Core.Models;
using Umbraco.AI.Core.Providers;

namespace InstallTest;

[AIProvider("scripted", "Scripted (tests)")]
public class ScriptedProvider : AIProviderBase<ScriptedSettings>
{
    public ScriptedProvider(IAIProviderInfrastructure infrastructure) : base(infrastructure)
        => WithCapability<ScriptedChatCapability>();
}

public class ScriptedSettings
{
    [AIField]
    public string Tool { get; set; } = "ci_site_overview";
}

public class ScriptedChatCapability(IAIProvider provider) : AIChatCapabilityBase<ScriptedSettings>(provider)
{
    protected override IChatClient CreateClient(ScriptedSettings settings, string? modelId) => new ScriptedChatClient(settings.Tool);

    protected override Task<IReadOnlyList<AIModelDescriptor>> GetModelsAsync(ScriptedSettings settings, CancellationToken cancellationToken = default)
        => Task.FromResult<IReadOnlyList<AIModelDescriptor>>([new AIModelDescriptor(new AIModelRef("scripted", "scripted"), "scripted", null)]);
}

public sealed class ScriptedChatClient(string tool) : IChatClient
{
    // The starter prompts' wording, for questions that don't name a tool.
    private static readonly (string Words, string Tool)[] Wording =
    [
        ("this page", "ci_page_insights"),
        ("need attention", "ci_pages_needing_attention"),
    ];

    private ChatMessage Next(IEnumerable<ChatMessage> messages, ChatOptions? options)
    {
        var list = messages.ToList();
        var offered = (options?.Tools ?? []).Select(t => t.Name).Order().ToList();
        Console.WriteLine($"SCRIPTED-MODEL tools offered: [{string.Join(", ", offered)}]");
        var instructions = string.Join(" | ", new[] { options?.Instructions }
            .Concat(list.Where(m => m.Role == ChatRole.System).Select(m => m.Text))
            .Where(t => !string.IsNullOrWhiteSpace(t)));
        Console.WriteLine("SCRIPTED-MODEL instructions: " + instructions.Replace("\n", " "));
        // Only this question's turns: a chat can hold earlier questions and their tool answers.
        var question = list.FindLastIndex(m => m.Role == ChatRole.User);
        var turn = question < 0 ? list : list[question..];
        var result = turn.SelectMany(m => m.Contents).OfType<FunctionResultContent>().LastOrDefault();
        if (result is not null)
        {
            var text = result.Result is JsonElement { ValueKind: JsonValueKind.String } s ? s.GetString() : result.Result?.ToString();
            Console.WriteLine("SCRIPTED-MODEL tool answer: " + text?.Replace("\n", " | "));
            return new ChatMessage(ChatRole.Assistant, "Scripted answer: " + text);
        }
        var asked = question < 0 ? "" : list[question].Text;
        var name = offered.FirstOrDefault(t => asked.Contains(t, StringComparison.Ordinal))
            ?? Wording.Where(w => asked.Contains(w.Words, StringComparison.OrdinalIgnoreCase) && offered.Contains(w.Tool)).Select(w => w.Tool).FirstOrDefault()
            ?? tool;
        var at = asked.IndexOf("args:", StringComparison.Ordinal);
        var arguments = at < 0
            ? new Dictionary<string, object?>()
            : JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(asked[(at + 5)..])!.ToDictionary(a => a.Key, a => (object?)a.Value);
        return new ChatMessage(ChatRole.Assistant, [new FunctionCallContent("call-" + Guid.NewGuid().ToString("N")[..8], name, arguments)]);
    }

    public Task<ChatResponse> GetResponseAsync(IEnumerable<ChatMessage> messages, ChatOptions? options = null, CancellationToken cancellationToken = default)
        => Task.FromResult(new ChatResponse(Next(messages, options)) { FinishReason = ChatFinishReason.Stop });

    public async IAsyncEnumerable<ChatResponseUpdate> GetStreamingResponseAsync(IEnumerable<ChatMessage> messages, ChatOptions? options = null,
        [EnumeratorCancellation] CancellationToken cancellationToken = default)
    {
        var msg = Next(messages, options);
        await Task.Yield();
        yield return new ChatResponseUpdate(ChatRole.Assistant, msg.Contents) { MessageId = Guid.NewGuid().ToString("N") };
    }

    public object? GetService(Type serviceType, object? serviceKey = null) => null;
    public void Dispose() { }
}
