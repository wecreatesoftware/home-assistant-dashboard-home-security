const pictureGridStyles = new URL('./wcs-home-security.css', import.meta.url);
const doorSensorClasses = new Set(['door', 'garage_door', 'opening']);
const doorCoverClasses = new Set(['door', 'garage']);

class WcsCameraGrid extends HTMLElement {
  #hass;
  #cards = [];
  #generation = 0;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = pictureGridStyles.href;
    this.grid = document.createElement('div');
    this.grid.className = 'camera-grid';
    this.shadowRoot.append(stylesheet, this.grid);
  }

  setConfig(config) {
    if (!Array.isArray(config.entities)) throw new Error('Camera entities must be a list.');
    void this.#render(config.entities);
  }

  set hass(hass) {
    this.#hass = hass;
    for (const card of this.#cards) card.hass = hass;
  }

  getGridOptions() {
    return { columns: 'full', rows: 'auto' };
  }

  async #render(entities) {
    const generation = ++this.#generation;
    try {
      const helpers = await window.loadCardHelpers();
      if (generation !== this.#generation) return;
      this.#cards = entities.map((entity) => {
        const card = helpers.createCardElement({
          type: 'picture-entity', entity, show_name: true, show_state: false,
          aspect_ratio: '16:9', tap_action: { action: 'more-info' },
        });
        if (this.#hass) card.hass = this.#hass;
        return card;
      });
      this.grid.replaceChildren(...this.#cards);
    } catch (error) {
      if (generation !== this.#generation) return;
      console.error('WCS Home Security camera grid:', error);
      this.grid.textContent = 'Camera previews could not be loaded.';
    }
  }
}

class WcsHomeSecurityStrategy extends HTMLElement {
  static registryDependencies = ['entities', 'devices', 'areas', 'floors'];

  static getCreateSuggestions() {
    return { title: 'Security Monitor', icon: 'mdi:shield-home' };
  }

  static async generate(config, hass) {
    const hiddenSections = new Set(Array.isArray(config?.hide_sections) ? config.hide_sections : []);
    const hideEmptySections = config?.hide_empty_sections === true;
    const automations = [];
    const locksByFloor = new Map();
    const doors = [];
    const cameras = [];
    const name = (id) => hass.states[id].attributes.friendly_name || id;
    const compare = (a, b) => a.localeCompare(b, hass.locale?.language);

    for (const id of Object.keys(hass.states).sort((a, b) => compare(name(a), name(b)))) {
      const entity = hass.entities?.[id];
      if (entity?.hidden || entity?.entity_category) continue;
      const labels = entity?.labels ?? [];

      if (id.startsWith('automation.') && labels.includes('wcs_home_security_automations_show')) {
        const runAction = {
          action: 'perform-action', perform_action: 'automation.trigger',
          target: { entity_id: id }, data: { skip_condition: false },
          confirmation: { text: `Run ${name(id)}?`, confirm_text: 'Run' },
        };
        automations.push({
          type: 'tile', entity: id, icon: 'mdi:play', hide_state: true,
          tap_action: runAction, icon_tap_action: runAction, grid_options: { columns: 6 },
        });
      }
      if (id.startsWith('camera.') && !labels.includes('wcs_home_security_cameras_hide')) {
        cameras.push(id);
      }
      const deviceClass = hass.states[id].attributes.device_class;
      const reportsDoor = id.startsWith('binary_sensor.') && doorSensorClasses.has(deviceClass);
      const operatesDoor = id.startsWith('cover.') && doorCoverClasses.has(deviceClass);
      if ((reportsDoor || operatesDoor) && !labels.includes('wcs_home_security_doors_hide')) {
        doors.push({
          type: 'tile', entity: id, grid_options: { columns: 6 },
          tap_action: { action: 'more-info' }, icon_tap_action: { action: 'more-info' },
        });
      }
      if (id.startsWith('lock.') && !labels.includes('wcs_home_security_locks_hide')) {
        const device = hass.devices?.[entity?.device_id];
        const area = hass.areas?.[entity?.area_id ?? device?.area_id];
        const floor = hass.floors?.[area?.floor_id];
        const key = area?.floor_id ?? '';
        if (!locksByFloor.has(key)) locksByFloor.set(key, { floor, cards: [] });
        locksByFloor.get(key).cards.push({ type: 'tile', entity: id, grid_options: { columns: 6 } });
      }
    }

    const locks = [...locksByFloor.values()].sort((a, b) => {
      if (!a.floor) return b.floor ? 1 : 0;
      if (!b.floor) return -1;
      return compare(a.floor.name, b.floor.name);
    }).flatMap(({ floor, cards }) => [
      { type: 'heading', heading: floor?.name ?? 'Other', heading_style: 'subtitle' },
      ...cards,
    ]);

    const cameraCards = cameras.length ? [{ type: 'custom:wcs-camera-grid', entities: cameras }] : [];
    const sections = [
      ['automations', 'Automations', automations, 'Add the `wcs-home-security-automations-show` label to an automation to show it here.'],
      ['locks', 'Locks', locks, 'No locks found.'],
      ['doors', 'Doors & Garage', doors, 'No door or garage entities found.'],
      ['cameras', 'Cameras', cameraCards, 'No cameras found.'],
    ];
    return { views: [{
      title: 'Security Monitor', path: 'overview', type: 'sections', max_columns: 4,
      sections: sections
        .filter(([key, , cards]) => !hiddenSections.has(key) && (!hideEmptySections || cards.length > 0))
        .map(([, title, cards, emptyMessage]) => this.section(title, cards, emptyMessage)),
    }] };
  }

  static section(title, cards, emptyMessage) {
    return {
      type: 'grid', column_span: 4,
      cards: [
        { type: 'heading', heading: title },
        ...(cards.length ? cards : [{ type: 'markdown', content: emptyMessage }]),
      ],
    };
  }
}

customElements.define('wcs-camera-grid', WcsCameraGrid);
customElements.define('ll-strategy-dashboard-wcs-home-security', WcsHomeSecurityStrategy);
window.customStrategies ??= [];
window.customStrategies.push({
  type: 'wcs-home-security', strategyType: 'dashboard', name: 'WCS Home Security',
  description: 'Discover locks and camera previews automatically and pin automation shortcuts.',
});
