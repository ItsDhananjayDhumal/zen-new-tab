"use strict";

/* global ExtensionAPI */
const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");

const ICON_SIZE = 128;

async function savedIcon(url) {
  try {
    const icon = await PlacesUtils.favicons.getFaviconForPage(Services.io.newURI(url), ICON_SIZE);
    return icon?.dataURI?.spec || null;
  } catch (e) {
    return null;
  }
}

this.newTabHelp = class extends ExtensionAPI {
  getAPI() {
    return {
      newTabHelp: {
        // Names of all fonts installed on this computer.
        async fonts() {
          const list = Cc["@mozilla.org/gfx/fontenumerator;1"].createInstance(Ci.nsIFontEnumerator);
          return Array.from(list.EnumerateAllFonts());
        },

        // The icon Zen saved when the site was visited. Nothing is downloaded.
        async icon(url) {
          let uri;
          try {
            uri = Services.io.newURI(url);
          } catch (e) {
            return null;
          }
          if (!uri.schemeIs("http") && !uri.schemeIs("https")) {
            return null;
          }
          const exact = await savedIcon(uri.spec);
          if (exact) {
            return exact;
          }
          // This exact address may never have been opened: try other pages of the site.
          const reversed = [...uri.host.replace(/^www\./, "")].reverse().join("") + ".";
          const db = await PlacesUtils.promiseDBConnection();
          const rows = await db.executeCached(
            `SELECT url FROM moz_places WHERE rev_host IN (:host, :www) AND last_visit_date NOT NULL
             ORDER BY frecency DESC LIMIT 8`,
            { host: reversed, www: reversed + "www." }
          );
          for (const row of rows) {
            const icon = await savedIcon(row.getResultByName("url"));
            if (icon) {
              return icon;
            }
          }
          return null;
        },
      },
    };
  }
};
