// Sample content for the listing screenshots (US-1204): a document type and a small, fictional site
// tree, created once at startup so the Insights tab has real documents to open. Not part of the package.
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Core.Events;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Strings;

namespace ListingScreenshots;

public sealed class SampleContentComposer : IComposer
{
    public void Compose(IUmbracoBuilder builder) =>
        builder.AddNotificationAsyncHandler<UmbracoApplicationStartedNotification, SampleContent>();
}

public sealed class SampleContent(IContentTypeService types, IContentService content, IShortStringHelper strings)
    : INotificationAsyncHandler<UmbracoApplicationStartedNotification>
{
    public async Task HandleAsync(UmbracoApplicationStartedNotification notification, CancellationToken cancellationToken)
    {
        if (content.GetRootContent().Any()) return;

        var page = new ContentType(strings, -1)
        {
            Key = Guid.NewGuid(), Alias = "page", Name = "Page", Icon = "icon-document", AllowedAsRoot = true,
        };
        page.AllowedContentTypes = [new ContentTypeSort(page.Key, 0, page.Alias)];
        // CreateAsync exists in Umbraco 17 and 18 (18 removed the synchronous Save).
        var created = await types.CreateAsync(page, Constants.Security.SuperUserKey);
        if (!created.Success) throw new InvalidOperationException($"Sample document type not created: {created.Result}");

        IContent Add(string name, int parentId)
        {
            var item = content.Create(name, parentId, page.Alias);
            content.Save(item);
            content.Publish(item, ["*"]);
            return item;
        }

        var home = Add("Home", -1);
        var products = Add("Products", home.Id);
        foreach (var name in new[] { "Trail Running Shoes", "Hiking Boots", "Rain Jackets" }) Add(name, products.Id);
        Add("Pricing", home.Id);
        var guides = Add("Guides", home.Id);
        foreach (var name in new[] { "Spring Hiking Checklist", "Choosing a Tent" }) Add(name, guides.Id);
        Add("About Us", home.Id);
        Add("Contact", home.Id);
    }
}
