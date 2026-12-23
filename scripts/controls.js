/*!
 * Daggerheart: Fear Tracker
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, SYSTEM_ID, SYSTEM_FEAR_SETTING, VISIBILITY_SETTING } from "./constants.js";
import { getFear, getMaxFear } from "./helpers.js";

/**
 * Changes the system's Fear by delta, clamped to [0, max Fear].
 * No-op for non-GM clients.
 * @param {number} delta
 * @returns {Promise<void>}
 */
export async function changeFear(delta) {
    if (!game.user.isGM) return;
    const current = getFear();
    const next = Math.clamp(current + delta, 0, getMaxFear());
    if (next !== current) await game.settings.set(SYSTEM_ID, SYSTEM_FEAR_SETTING, next);
}

/**
 * Creates a +/- control button as a plain HTML button (no image assets).
 * stopPropagation on mousedown prevents the parent drag handler from stealing the click.
 * @param {string} type - "plus" or "minus"
 * @param {Function} onClick
 * @returns {HTMLButtonElement}
 */
export function createControlBtn(type, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = type === "plus" ? "+" : "−";
    btn.className = `control-btn control-btn-${type}`;
    btn.setAttribute("aria-label", type === "plus" ? "Add Fear" : "Remove Fear");

    btn.addEventListener("mousedown", (e) => {
        e.stopPropagation();
        e.preventDefault();
    });

    btn.addEventListener("click", (e) => {
        e.stopPropagation();
        e.preventDefault();
        onClick();
    });

    return btn;
}

/**
 * Creates the eye-icon button that toggles tracker visibility.
 * applyVisibility sets the icon for the current state once the button is in the page.
 * @returns {HTMLElement}
 */
export function createVisibilityBtn() {
    const eye = document.createElement("i");
    eye.className = "fas fa-eye visibility-icon";

    eye.addEventListener("mousedown", (e) => {
        e.stopPropagation();
        e.preventDefault();
    });

    eye.addEventListener("click", async (e) => {
        e.stopPropagation();
        e.preventDefault();
        if (!game.user.isGM) return;
        const newState = !game.settings.get(MODULE_ID, VISIBILITY_SETTING);
        await game.settings.set(MODULE_ID, VISIBILITY_SETTING, newState);
    });

    return eye;
}

/**
 * Applies the "button" visibility mode to the tracker. A hidden tracker stays dimmed for the GM,
 * who needs the eye button to bring it back, and disappears for players.
 */
export function applyVisibility() {
    if (game.settings.get(MODULE_ID, "visibilityMode") !== "button") return;
    const el = document.getElementById("fear-tracker-container");
    if (!el) return;

    const visible = game.settings.get(MODULE_ID, VISIBILITY_SETTING);
    el.style.opacity = visible ? "1" : (game.user.isGM ? "0.5" : "0");
    // Opacity alone would leave an invisible bar taking the clicks meant for the canvas.
    el.style.visibility = visible || game.user.isGM ? "visible" : "hidden";

    const icon = el.querySelector(".visibility-icon");
    icon?.classList.toggle("fa-eye", visible);
    icon?.classList.toggle("fa-eye-slash", !visible);
}

/**
 * Attaches drag-and-drop positioning to a tracker element.
 * Position is persisted to a client-scoped setting on mouseup.
 * @param {HTMLElement} tracker
 * @param {string} settingKey
 */
export function setupDrag(tracker, settingKey) {
    let offset = { x: 0, y: 0 };
    let isDragging = false;

    function onMouseMove(event) {
        if (!isDragging) return;
        event.preventDefault();
        const maxLeft = window.innerWidth * 0.5;
        const maxTop = window.innerHeight - tracker.offsetHeight;
        const newLeft = Math.max(-maxLeft, Math.min(event.clientX - offset.x, maxLeft));
        const newTop = Math.max(0, Math.min(event.clientY - offset.y, maxTop));
        tracker.style.left = `${newLeft}px`;
        tracker.style.top = `${newTop}px`;
    }

    function onMouseUp(event) {
        if (!isDragging) return;
        event.preventDefault();
        isDragging = false;
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
        game.settings.set(MODULE_ID, settingKey, {
            top: tracker.style.top,
            left: tracker.style.left
        });
    }

    tracker.addEventListener("mousedown", (event) => {
        // Buttons and pips handle their own stopPropagation, but guard here too
        if (event.target.closest(".control-btn") || event.target.closest(".visibility-icon") || event.target.closest(".pip-wrapper")) return;
        event.preventDefault();
        isDragging = true;
        offset = {
            x: event.clientX - tracker.offsetLeft,
            y: event.clientY - tracker.offsetTop
        };
        window.addEventListener("mousemove", onMouseMove);
        window.addEventListener("mouseup", onMouseUp);
    });
}
