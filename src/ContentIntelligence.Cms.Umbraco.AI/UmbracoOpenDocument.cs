using System.Text.Json;
using Umbraco.AI.Core.EntityAdapter;
using Umbraco.AI.Core.RuntimeContext;
using AIKeys = Umbraco.AI.Core.Constants.ContextKeys;

namespace ContentIntelligence.Cms.Umbraco.AI;

/// <summary>The document an editor has open in the Copilot: its key, the culture being edited and its name.</summary>
internal sealed record OpenDocument(Guid Key, string? Culture, string? Name)
{
    /// <summary>
    /// Reads the open document from Umbraco AI's runtime context (US-1366): the Copilot puts the document's key
    /// in <c>EntityId</c> and the variant being edited in <c>SerializedEntity</c>. Null outside the Copilot (the
    /// agent API has no document) and for anything that isn't a document.
    /// </summary>
    public static OpenDocument? From(AIRuntimeContext? context)
    {
        if (context?.Data is not { } data)
            return null;
        var entity = EntityFrom(data.GetValueOrDefault(AIKeys.SerializedEntity));
        var type = Text(data.GetValueOrDefault(AIKeys.EntityType)) ?? entity?.EntityType;
        if (!string.Equals(type, "document", StringComparison.OrdinalIgnoreCase))
            return null;
        var id = Text(data.GetValueOrDefault(AIKeys.EntityId)) ?? entity?.Unique;
        if (!Guid.TryParse(id, out var key))
            return null;
        return new OpenDocument(key, Blank(entity?.Culture), Blank(entity?.Name));
    }

    private sealed record Entity(string? EntityType, string? Unique, string? Name, string? Culture);

    private static Entity? EntityFrom(object? value) => value switch
    {
        AISerializedEntity entity => new Entity(entity.EntityType, entity.Unique, entity.Name, entity.Culture),
        // Read by hand: AISerializedEntity requires its Data, which isn't needed here.
        JsonElement { ValueKind: JsonValueKind.Object } json => new Entity(
            Property(json, "entityType"), Property(json, "unique"), Property(json, "name"), Property(json, "culture")),
        _ => null,
    };

    private static string? Property(JsonElement json, string name)
    {
        foreach (var property in json.EnumerateObject())
            if (string.Equals(property.Name, name, StringComparison.OrdinalIgnoreCase))
                return Text(property.Value);
        return null;
    }

    private static string? Text(object? value) => value switch
    {
        null => null,
        JsonElement { ValueKind: JsonValueKind.String } json => Blank(json.GetString()),
        JsonElement => null,
        _ => Blank(value.ToString()),
    };

    private static string? Blank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value;
}
