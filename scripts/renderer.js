import { MODULE_ID, VISIBILITY_SETTING } from "./constants.js";
import { getFear, getMaxFear, getThemeAsset, refreshAutoVisibility } from "./helpers.js";
import { changeFear, createControlBtn, createVisibilityBtn, setupDrag } from "./controls.js";

/**
 * Redraws the pips for the current Fear and brings an auto-hidden tracker back.
 */
export function updatePips() {
    updateUI();
    refreshAutoVisibility();
}

/**
 * Animates each pip wrapper to its correct position and opacity without rebuilding the DOM.
 * Falls back to reRender when the DOM pip count doesn't match the maximum Fear (it changed).
 */
export function updateUI() {
    const slider = document.getElementById("slider-bar");
    if (!slider) return;

    const totalPips = getMaxFear();
    const pips = slider.querySelectorAll(".pip-wrapper");
    if (pips.length !== totalPips) {
        reRender();
        return;
    }

    const fear = getFear();
    const emptyPips = totalPips - fear;
    // Active pips pack from the right edge: total width minus their combined width minus padding
    const activeStart = slider.clientWidth - (fear * 28) - 15;

    pips.forEach((pip, i) => {
        const isActive = i >= emptyPips;
        const left = isActive ? activeStart + ((i - emptyPips) * 28) : (i * 28) + 15;

        pip.style.left = `${left}px`;
        pip.querySelector(".pip-inactive").style.opacity = isActive ? "0" : "1";
        pip.querySelector(".pip-active").style.opacity = isActive ? "1" : "0";
    });
}

/**
 * Destroys and recreates the tracker DOM element.
 */
export function reRender() {
    const el = document.getElementById("fear-tracker-container");
    if (el) el.remove();
    renderLargeTracker();
}

/**
 * Builds and injects the full tracker DOM into document.body.
 * No-op when hideTrackerClient is enabled for this client.
 */
export function renderLargeTracker() {
    if (game.settings.get(MODULE_ID, "hideTrackerClient")) return;

    const isGM = game.user.isGM;
    const pos = game.settings.get(MODULE_ID, "largeTrackerPosition");
    const sizeSetting = game.settings.get(MODULE_ID, "trackerSize");
    const sizeMap = { small: 0.6, normal: 1.0, large: 1.4 };
    const scale = sizeMap[sizeSetting] || 1.0;
    const pipTintColor = game.settings.get(MODULE_ID, "pipTintColor");
    const visibilityMode = game.settings.get(MODULE_ID, "visibilityMode");

    const pipOffsets = { small: "-1px", normal: "-2px", large: "-1px" };
    const pipMarginTop = pipOffsets[sizeSetting] || "4px";

    const preferredWidth = game.settings.get(MODULE_ID, "trackerWidth");
    const maxAllowedWidth = (window.innerWidth / scale) - 40;
    const finalWidth = Math.min(preferredWidth, maxAllowedWidth);

    const container = document.createElement("div");
    container.id = "fear-tracker-container";
    container.style.left = pos.left || "100px";
    container.style.top = pos.top || "100px";
    if (scale !== 1.0) container.style.transform = `scale(${scale})`;

    if (visibilityMode === "none" || visibilityMode === "auto") {
        container.style.opacity = "1";
    } else {
        const visible = game.settings.get(MODULE_ID, VISIBILITY_SETTING);
        container.style.opacity = visible ? "1" : (isGM ? "0.5" : "0");
    }

    const sliderWrapper = document.createElement("div");
    sliderWrapper.className = "fear-slider-wrapper";

    const slider = document.createElement("div");
    slider.id = "slider-bar";
    slider.style.width = `${finalWidth}px`;
    slider.style.backgroundImage = `url(${getThemeAsset("slider")})`;

    const totalPips = getMaxFear();

    const pipContainer = document.createElement("div");
    pipContainer.className = "pip-container";

    const inactiveSrc = getThemeAsset("pipInactive");
    const activeSrc = getThemeAsset("pipActive");
    const enablePulse = game.settings.get(MODULE_ID, "enablePulse");
    const enableScaleAnim = game.settings.get(MODULE_ID, "enableScaleAnimation");

    for (let i = 0; i < totalPips; i++) {
        const pipWrapper = document.createElement("div");
        pipWrapper.className = "pip-wrapper";
        pipWrapper.style.marginTop = pipMarginTop;

        const inactiveImg = document.createElement("img");
        inactiveImg.src = inactiveSrc;
        inactiveImg.className = "pip-img pip-inactive";

        let activeElement;
        if (pipTintColor && pipTintColor.trim() !== "") {
            activeElement = document.createElement("div");
            activeElement.className = "pip-active-group pip-active";
            const baseImg = document.createElement("img");
            baseImg.src = activeSrc;
            baseImg.className = "pip-img pip-active-base";
            const tintLayer = document.createElement("div");
            tintLayer.className = "pip-tint-layer";
            tintLayer.style.backgroundColor = pipTintColor;
            tintLayer.style.maskImage = `url(${activeSrc})`;
            tintLayer.style.webkitMaskImage = `url(${activeSrc})`;
            tintLayer.style.maskSize = "contain";
            tintLayer.style.webkitMaskSize = "contain";
            tintLayer.style.maskRepeat = "no-repeat";
            tintLayer.style.webkitMaskRepeat = "no-repeat";
            tintLayer.style.maskPosition = "center";
            tintLayer.style.webkitMaskPosition = "center";
            activeElement.appendChild(baseImg);
            activeElement.appendChild(tintLayer);
        } else {
            activeElement = document.createElement("img");
            activeElement.src = activeSrc;
            activeElement.className = "pip-img pip-active";
        }

        if (enablePulse) activeElement.classList.add("pulse");
        if (enableScaleAnim) activeElement.classList.add("breathing");
        activeElement.style.opacity = "0";

        pipWrapper.appendChild(inactiveImg);
        pipWrapper.appendChild(activeElement);

        if (isGM) {
            pipWrapper.classList.add("clickable");
            pipWrapper.addEventListener("mousedown", (e) => {
                e.stopPropagation();
                e.preventDefault();
            });
            pipWrapper.addEventListener("click", (e) => {
                e.stopPropagation();
                e.preventDefault();
                // Active pip (right side) removes fear; inactive pip (left side) adds it
                changeFear(i >= getMaxFear() - getFear() ? -1 : 1);
            });
        }

        pipContainer.appendChild(pipWrapper);
    }
    slider.appendChild(pipContainer);

    if (isGM) {
        const showButtons = game.settings.get(MODULE_ID, "showControlButtons");
        if (showButtons) {
            const minus = createControlBtn("minus", () => changeFear(-1));
            const plus = createControlBtn("plus", () => changeFear(1));
            sliderWrapper.appendChild(minus);
            sliderWrapper.appendChild(slider);
            sliderWrapper.appendChild(plus);
        } else {
            sliderWrapper.appendChild(slider);
        }
        if (visibilityMode === "button") {
            sliderWrapper.appendChild(createVisibilityBtn());
        }
    } else {
        sliderWrapper.appendChild(slider);
    }

    container.appendChild(sliderWrapper);
    setupDrag(container, "largeTrackerPosition");
    document.body.appendChild(container);

    if (visibilityMode === "auto") {
        container.addEventListener("mouseenter", refreshAutoVisibility);
        container.addEventListener("mousemove", refreshAutoVisibility);
        container.addEventListener("click", refreshAutoVisibility);
        refreshAutoVisibility();
    }

    updateUI();
}

/**
 * Performs the initial render. Called once from the ready hook.
 */
export function initializeTracker() {
    reRender();
}
