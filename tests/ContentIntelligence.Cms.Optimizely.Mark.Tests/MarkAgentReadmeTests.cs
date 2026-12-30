using System.Text.RegularExpressions;
using ContentIntelligence.Assistant;

namespace ContentIntelligence.Cms.Optimizely.Mark.Tests;

/// <summary>
/// US-1373: the Mark agent's instructions and starter prompts in the package readme, which admins paste into Mark.
/// Checks they name the real tools and the rules the story asks for, so a renamed tool can't leave them stale.
/// </summary>
public class MarkAgentReadmeTests
{
    private static readonly string Readme = File.ReadAllText(Path.Combine(RepoRoot(), "docs", "package", "optimizely-mark", "README.md"));

    private static string RepoRoot()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        {
            if (File.Exists(Path.Combine(dir.FullName, "ContentIntelligence.slnx")))
                return dir.FullName;
        }
        throw new InvalidOperationException("Repository root not found.");
    }

    private static string Between(string marker)
    {
        var match = Regex.Match(Readme, $"<!-- {marker} -->\\n(.*?)\\n<!-- /{marker} -->", RegexOptions.Singleline);
        Assert.True(match.Success, $"The readme has no {marker} block.");
        return match.Groups[1].Value;
    }

    [Fact]
    public void The_instructions_name_each_of_the_five_tools()
    {
        var instructions = Between("agent-instructions");

        string[] ids = [AssistantToolIds.PageInsights, AssistantToolIds.SiteOverview, AssistantToolIds.PagesNeedingAttention,
            AssistantToolIds.TopPages, AssistantToolIds.TrafficSources];
        Assert.All(ids, id => Assert.Contains($"`{id}`", instructions));
    }

    [Fact]
    public void The_instructions_ask_for_cited_figures_period_and_site_no_invented_numbers_and_the_public_url()
    {
        var instructions = Between("agent-instructions");

        Assert.Contains("Never estimate, round or invent a number", instructions);
        Assert.Contains("say which site and period they are for", instructions);
        Assert.Contains("Pass the page's public URL", instructions);
    }

    [Fact]
    public void The_instructions_end_with_the_request_variable_the_readme_has_the_admin_add()
    {
        var instructions = Between("agent-instructions");

        Assert.EndsWith("The editor's request: [[request]]\n```", instructions);
        Assert.Contains("the name to `request`", Readme);
    }

    [Fact]
    public void There_are_two_example_prompts_and_the_starter_prompt_fits_marks_limit()
    {
        var prompts = Between("starter-prompts").Split('\n').Where(l => l.StartsWith("- ")).Select(l => l[2..]).ToList();

        Assert.Equal(2, prompts.Count);
        Assert.Contains("[page URL]", prompts[0]);
        Assert.All(prompts, p => Assert.True(p.Length <= 2000, "Mark's starter prompt takes up to 2,000 characters."));
    }
}
