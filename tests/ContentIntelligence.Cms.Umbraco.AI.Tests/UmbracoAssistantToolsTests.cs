using System.Reflection;
using ContentIntelligence.Assistant;
using ContentIntelligence.Assistant.Tests;
using ContentIntelligence.Cms.Umbraco.AI.Tools;
using Umbraco.AI.Core.Tools;
using Umbraco.Cms.Core.Security;

namespace ContentIntelligence.Cms.Umbraco.AI.Tests;

public class UmbracoAssistantToolsTests
{
    private static readonly Type[] ToolTypes = typeof(PageInsightsTool).Assembly.GetTypes()
        .Where(t => t.GetCustomAttribute<AIToolAttribute>() is not null).ToArray();

    [Fact]
    public void Every_tool_of_the_tool_layer_has_an_Umbraco_AI_tool()
    {
        var ids = ToolTypes.Select(t => t.GetCustomAttribute<AIToolAttribute>()!.Id).OrderBy(x => x);
        Assert.Equal(AssistantTools.All.Select(t => t.Id).OrderBy(x => x), ids);
    }

    [Fact]
    public void Each_tool_uses_the_tool_layers_name_args_and_description_and_the_content_read_scope()
    {
        foreach (var type in ToolTypes)
        {
            var attribute = type.GetCustomAttribute<AIToolAttribute>()!;
            var definition = AssistantTools.All.Single(t => t.Id == attribute.Id);
            Assert.Equal(definition.Name, attribute.Name);
            Assert.Equal("content-read", attribute.ScopeId);
            Assert.Equal(typeof(AIToolBase<>).MakeGenericType(definition.ArgsType), type.BaseType);

            var tool = Activator.CreateInstance(type, Tools(new FakeSecurity()));
            Assert.Equal(definition.Description, type.GetProperty("Description")!.GetValue(tool));
        }
    }

    [Theory]
    [InlineData(null, false)]
    [InlineData(new string[0], false)]
    [InlineData(new[] { "Umb.Section.Content", "Umb.Section.Media" }, false)]
    [InlineData(new[] { "Umb.Section.Content", "ContentIntelligence.Section" }, true)]
    [InlineData(new[] { "contentintelligence.section" }, true)]
    public void Access_follows_the_Content_Intelligence_section(string[]? sections, bool expected)
        => Assert.Equal(expected, UmbracoAssistantTools.HasAccess(sections));

    [Fact]
    public async Task Without_a_signed_in_user_the_tools_say_no_access_and_dont_ask_Matomo()
    {
        var provider = new FakeAnalyticsProvider();
        var answer = await Tools(new FakeSecurity(), provider).RunAsync(AssistantToolIds.SiteOverview, new SiteOverviewArgs(), default);

        Assert.Equal(UmbracoAssistantTools.NoAccess, answer);
        Assert.Null(provider.LastPeriod);
    }

    private static UmbracoAssistantTools Tools(IBackOfficeSecurityAccessor security, FakeAnalyticsProvider? provider = null)
        => new(new AssistantToolRunner(provider ?? new FakeAnalyticsProvider(), null, null, null, null), security);

    private sealed class FakeSecurity : IBackOfficeSecurityAccessor
    {
        public IBackOfficeSecurity? BackOfficeSecurity => null;
    }
}
