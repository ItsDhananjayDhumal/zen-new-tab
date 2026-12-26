// My New Tab: tells Zen to run my-new-tab.cfg when it starts.
// Zen reads these files from Z to A and the last one wins: this name must sort before
// "tabs-on-top-prefs.js". The .cfg file then runs the Tabs on Top script as well.
pref("general.config.filename", "my-new-tab.cfg");
pref("general.config.obscure_value", 0);
pref("general.config.sandbox_enabled", false);
