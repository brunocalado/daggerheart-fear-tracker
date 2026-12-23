import { MODULE_ID, SYSTEM_ID, SYSTEM_FEAR_SETTING, SYSTEM_HOMEBREW_SETTING, VISIBILITY_SETTING } from "./constants.js";
import { applyPulseColor, checkAndHideSystemBar } from "./helpers.js";
import { registerSettings } from "./settings.js";
import { toggleVisibilityUI } from "./controls.js";
import { updatePips, reRender, initializeTracker } from "./renderer.js";
import { registerTheme } from "./theme-api.js";

Hooks.once("init", () => {
    // Expose the public theme API. Other modules should read this in their own "init" or
    // "ready" hook; registerTheme() works correctly from either since it patches the live
    // setting if registerSettings() below has already run.
    const module = game.modules.get(MODULE_ID);
    if (module) module.api = { registerTheme };

    registerSettings();
});

Hooks.once("ready", async () => {
    try {
        applyPulseColor();

        if (game.user.isGM) {
            const isVisible = game.settings.get(MODULE_ID, VISIBILITY_SETTING);
            if (isVisible === undefined) {
                await game.settings.set(MODULE_ID, VISIBILITY_SETTING, true);
            }

            // Migration: the "custom" theme choice was replaced by the "Use Custom Images"
            // toggle. Worlds still storing the old value need to be moved onto the new scheme.
            if (game.settings.get(MODULE_ID, "theme") === "custom") {
                await game.settings.set(MODULE_ID, "useCustomImages", true);
                await game.settings.set(MODULE_ID, "theme", "stone");
            }
        }

        initializeTracker();
        checkAndHideSystemBar();

        window.FearTracker = {
            /**
             * Repositions the tracker. Omit x/y to reset to top center.
             * @param {number|string|null} x
             * @param {number|string|null} y
             * @returns {Promise<void>}
             */
            Reset: async (x = null, y = null) => {
                const el = document.getElementById("fear-tracker-container");
                if (!el) return;

                const sizeSetting = game.settings.get(MODULE_ID, "trackerSize");
                const sizeMap = { small: 0.6, normal: 1.0, large: 1.4 };
                const scale = sizeMap[sizeSetting] || 1.0;
                const visualWidth = el.offsetWidth * scale;

                const leftVal = x !== null ? (typeof x === "number" ? `${x}px` : x) : `${Math.max(0, (window.innerWidth / 2) - (visualWidth / 2))}px`;
                const topVal = y !== null ? (typeof y === "number" ? `${y}px` : y) : "100px";

                const newPos = { left: leftVal, top: topVal };
                await game.settings.set(MODULE_ID, "largeTrackerPosition", newPos);
                el.style.left = newPos.left;
                el.style.top = newPos.top;
                ui.notifications.info("Daggerheart Fear Tracker: Reset to Top Center.");
            }
        };
    } catch (err) {
        console.error("Daggerheart Fear Tracker | Initialization Error:", err);
    }
});

// The first write of a world setting fires createSetting and every later one updateSetting, so
// listening to updateSetting alone misses the first Fear change of a new world.
const FEAR_SETTING_KEYS = [SYSTEM_FEAR_SETTING, SYSTEM_HOMEBREW_SETTING].map(key => `${SYSTEM_ID}.${key}`);
for (const hook of ["createSetting", "updateSetting"]) {
    Hooks.on(hook, (setting) => {
        if (FEAR_SETTING_KEYS.includes(setting.key)) updatePips();
    });
}

Hooks.on("updateSetting", (setting) => {
    if (setting.key === `${MODULE_ID}.${VISIBILITY_SETTING}`) {
        toggleVisibilityUI();
    }

    if (setting.key.startsWith(MODULE_ID)) {
        if (setting.key.includes("pulseColor")) {
            applyPulseColor();
        } else if (
            setting.key.includes("pipTintColor") ||
            setting.key.includes("enablePulse") ||
            setting.key.includes("enableScaleAnimation") ||
            setting.key.includes("trackerSize") ||
            setting.key.includes("theme") ||
            setting.key.includes("showControlButtons") ||
            setting.key.includes("visibilityMode")
        ) {
            reRender();
        } else if (setting.key.includes("hideSystemBar")) {
            checkAndHideSystemBar();
        }
    }
});

let resizeTimeout;
window.addEventListener("resize", () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
        if (document.getElementById("slider-bar")) reRender();
    }, 200);
});
