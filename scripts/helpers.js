/*!
 * Daggerheart: Fear Tracker
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, SYSTEM_ID, SYSTEM_FEAR_SETTING } from "./constants.js";
import { getCustomTheme } from "./theme-api.js";

// Owned exclusively by refreshAutoVisibility; not exported.
let _autoHideTimer = null;

/**
 * Highest Fear the system allows, from its Homebrew settings.
 * @returns {number}
 */
export function getMaxFear() {
    return game.system.settings.homebrew.maxFear;
}

/**
 * Current Fear. Capped here because lowering the maximum leaves the stored value above it until
 * a GM client corrects it, and players may draw in between.
 * @returns {number}
 */
export function getFear() {
    return Math.min(game.settings.get(SYSTEM_ID, SYSTEM_FEAR_SETTING), getMaxFear());
}

/**
 * Resolves the filesystem path for a tracker asset based on the current theme setting.
 * @param {string} type - "slider" | "pipActive" | "pipInactive"
 * @returns {string}
 */
export function getThemeAsset(type) {
    const theme = game.settings.get(MODULE_ID, "theme");
    const fileMap = {
        slider: "slider.png", pipActive: "pip-active.png", pipInactive: "pip-inactive.png"
    };
    const customSettingMap = {
        slider: "sliderImage", pipActive: "pipActiveImage", pipInactive: "pipInactiveImage"
    };

    if (game.settings.get(MODULE_ID, "useCustomImages")) {
        const customPath = game.settings.get(MODULE_ID, customSettingMap[type]);
        if (customPath) return customPath;
    }

    const registeredTheme = getCustomTheme(theme);
    if (registeredTheme) return registeredTheme.assets[type];

    return `modules/${MODULE_ID}/assets/imgs/${theme}/${fileMap[type]}`;
}

/**
 * Writes the pulse glow color from settings into the CSS custom property.
 */
export function applyPulseColor() {
    const color = game.settings.get(MODULE_ID, "pulseColor");
    document.documentElement.style.setProperty("--fear-glow-color", color);
}

/**
 * Shows the tracker immediately and schedules it to fade after 10 seconds of inactivity.
 * No-op when visibilityMode is not "auto".
 */
export function refreshAutoVisibility() {
    const mode = game.settings.get(MODULE_ID, "visibilityMode");
    if (mode !== "auto") return;
    const el = document.getElementById("fear-tracker-container");
    if (!el) return;

    el.style.opacity = "1";
    if (_autoHideTimer) clearTimeout(_autoHideTimer);
    _autoHideTimer = setTimeout(() => {
        el.style.opacity = "0.5";
    }, 10000);
}

/**
 * Shows or hides the system's own Fear bar on this client. Done with a class because the
 * system's Appearance setting belongs to the user: a value written there from here could not be
 * told apart from their own choice when this option is turned off.
 */
export function applySystemBarVisibility() {
    document.body.classList.toggle("dh-ft-hide-system-bar", game.settings.get(MODULE_ID, "hideSystemBar"));
}
