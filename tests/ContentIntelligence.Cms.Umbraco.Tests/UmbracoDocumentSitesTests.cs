using System.Reflection;
using ContentIntelligence.Cms.Umbraco.Content;
using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using Microsoft.Extensions.Configuration;
using Umbraco.Cms.Core.Services.Navigation;

namespace ContentIntelligence.Cms.Umbraco.Tests;

/// <summary>US-1212, ADR-012: a document belongs to the site of its closest configured root.</summary>
public class UmbracoDocumentSitesTests
{
    // home -> careers -> jobs -> job-1, and home -> about
    private static readonly Guid Home = Guid.NewGuid(), Careers = Guid.NewGuid(), Jobs = Guid.NewGuid(), Job1 = Guid.NewGuid(), About = Guid.NewGuid();

    private static readonly Dictionary<Guid, Guid> Parents = new() { [Careers] = Home, [Jobs] = Careers, [Job1] = Jobs, [About] = Home };

    public class ParentsProxy : DispatchProxy
    {
        internal Dictionary<Guid, Guid> Parents = [];

        protected override object? Invoke(MethodInfo? method, object?[]? args)
        {
            if (method?.Name != nameof(IDocumentNavigationQueryService.TryGetParentKey))
                throw new NotSupportedException(method?.Name);
            var found = Parents.TryGetValue((Guid)args![0]!, out var parent);
            args[1] = found ? parent : null;
            return found;
        }
    }

    private sealed class Sites : IAnalyticsProviderFactory
    {
        IReadOnlyList<AnalyticsSite> IAnalyticsProviderFactory.Sites { get; } = [new("corporate", "Corporate"), new("careers", "Careers"), new("8", "8")];
        public IAnalyticsProvider For(AnalyticsSite site) => throw new NotSupportedException();
    }

    private static UmbracoDocumentSites Create(params (string Key, string Value)[] settings)
    {
        var navigation = DispatchProxy.Create<IDocumentNavigationQueryService, ParentsProxy>();
        ((ParentsProxy)(object)navigation).Parents = Parents;
        var config = new ConfigurationBuilder().AddInMemoryCollection(settings.ToDictionary(s => s.Key, s => (string?)s.Value)).Build();
        return new UmbracoDocumentSites(config, navigation, new Sites());
    }

    private static readonly (string, string)[] TwoRoots =
    [
        ("ContentIntelligence:Matomo:Sites:0:Key", "corporate"), ("ContentIntelligence:Matomo:Sites:0:SiteId", "7"),
        ("ContentIntelligence:Matomo:Sites:0:RootContentKey", Home.ToString()),
        ("ContentIntelligence:Matomo:Sites:1:Key", "careers"), ("ContentIntelligence:Matomo:Sites:1:SiteId", "3"),
        ("ContentIntelligence:Matomo:Sites:1:RootContentKey", Careers.ToString()),
    ];

    [Fact]
    public void The_closest_configured_root_wins()
    {
        var sites = Create(TwoRoots);

        Assert.Equal("careers", sites.SiteFor(Job1).Key); // job-1 -> jobs -> careers (root of "careers")
        Assert.Equal("careers", sites.SiteFor(Careers).Key); // a root belongs to its own site
        Assert.Equal("corporate", sites.SiteFor(About).Key); // about -> home (root of "corporate")
    }

    [Fact]
    public void A_document_under_no_configured_root_belongs_to_the_default_site()
    {
        Assert.Equal("corporate", Create().SiteFor(Job1).Key);
        Assert.Equal("corporate", Create(TwoRoots).SiteFor(Guid.NewGuid()).Key); // unknown document
    }

    [Fact]
    public void A_site_without_a_key_is_found_by_its_site_id_and_the_old_section_works_too()
    {
        var sites = Create(("Matomo:Sites:0:SiteId", "8"), ("Matomo:Sites:0:RootContentKey", Careers.ToString()));

        Assert.Equal("8", sites.SiteFor(Jobs).Key);
    }
}
