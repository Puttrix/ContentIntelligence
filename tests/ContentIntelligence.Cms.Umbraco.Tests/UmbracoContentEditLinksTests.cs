using System.Reflection;
using ContentIntelligence.Cms.Umbraco.Content;
using Umbraco.Cms.Core.Services;

namespace ContentIntelligence.Cms.Umbraco.Tests;

/// <summary>US-1215: pages in the "needs attention" list link to their document in the backoffice.</summary>
public class UmbracoContentEditLinksTests
{
    private static readonly Guid ContactKey = Guid.Parse("7b2a6c1e-0000-4000-8000-000000000174");

    /// <summary>An IDocumentUrlService that knows the routes in <paramref name="routes"/> (published, any culture).</summary>
    private static IDocumentUrlService Routes(Dictionary<string, Guid> routes, List<string> asked)
    {
        var service = DispatchProxy.Create<IDocumentUrlService, RouteProxy>();
        ((RouteProxy)(object)service).Init(routes, asked);
        return service;
    }

    public class RouteProxy : DispatchProxy
    {
        private Dictionary<string, Guid> _routes = [];
        private List<string> _asked = [];

        public void Init(Dictionary<string, Guid> routes, List<string> asked) => (_routes, _asked) = (routes, asked);

        protected override object? Invoke(MethodInfo? method, object?[]? args)
        {
            if (method?.Name != nameof(IDocumentUrlService.GetDocumentKeyByRoute))
                throw new NotSupportedException(method?.Name);
            var route = (string)args![0]!;
            Assert.Equal(false, args[^1]); // published content only (isDraft: false)
            _asked.Add(route);
            return _routes.TryGetValue(route, out var key) ? key : null;
        }
    }

    [Theory]
    [InlineData("/company/contact/contact-174")]
    [InlineData("/company/contact/contact-174/")]
    public void Links_a_path_with_or_without_a_trailing_slash_to_the_document(string path)
    {
        var links = new UmbracoContentEditLinks(Routes(new() { ["/company/contact/contact-174"] = ContactKey }, []));

        Assert.Equal($"/umbraco/section/content/workspace/document/edit/{ContactKey}", links.EditUrlFor(path));
    }

    [Fact]
    public void A_route_known_only_with_a_slash_is_found_too()
    {
        var links = new UmbracoContentEditLinks(Routes(new() { ["/about/"] = ContactKey }, []));

        Assert.NotNull(links.EditUrlFor("/about"));
    }

    [Fact]
    public void Tries_each_form_once_and_returns_null_for_an_unknown_page()
    {
        var asked = new List<string>();
        var links = new UmbracoContentEditLinks(Routes([], asked));

        Assert.Null(links.EditUrlFor("/blog/b/"));
        Assert.Equal(["/blog/b/", "/blog/b"], asked);
    }

    [Fact]
    public void The_root_is_asked_for_as_a_single_slash()
    {
        var asked = new List<string>();

        Assert.Null(new UmbracoContentEditLinks(Routes([], asked)).EditUrlFor("/"));
        Assert.Equal(["/"], asked);
    }
}
