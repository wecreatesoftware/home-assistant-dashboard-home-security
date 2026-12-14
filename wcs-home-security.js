const styles = `
.camera-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: var(--wcs-camera-gap, 12px);
}

.camera-grid > * {
  min-width: 0;
  --ha-card-border-radius: var(--wcs-camera-radius, 16px);
}

.status-tile { cursor: pointer; }

.status-tile ha-tile-badge {
  position: absolute;
  inset-block-start: 3px;
  inset-inline-end: 3px;
  inline-size: 16px;
  block-size: 16px;
}

.door-tile {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 12px;
  inline-size: 100%;
  min-block-size: 54px;
  padding: 8px 12px;
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: var(--primary-text-color);
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.door-tile:focus-visible {
  outline: 2px solid var(--primary-color);
  outline-offset: -2px;
}

.door-tile ha-state-icon {
  flex: none;
  color: var(--secondary-text-color);
}

.door-tile-text {
  display: grid;
  min-inline-size: 0;
}

.door-tile-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}

.door-tile-status { color: var(--secondary-text-color); }
.door-tile ha-state-icon[data-tone='closed'] { color: var(--wcs-door-closed-color, var(--success-color, #2e7d32)); }
.door-tile ha-state-icon[data-tone='open'] { color: var(--wcs-door-open-color, var(--error-color, #c62828)); }
.door-tile ha-state-icon[data-tone='moving'] { color: var(--wcs-door-moving-color, var(--warning-color, #9c5b00)); }
`;
const sectionDefaults = {
  automations: {
    title: 'Automations',
    show_label: 'wcs_home_security_automations_show',
    hide_label: 'wcs_home_security_automations_hide',
    empty_text: 'Add the `wcs-home-security-automations-show` label to an automation to show it here.',
    match: [{ domain: 'automation' }],
  },
  locks: {
    title: 'Locks',
    hide_label: 'wcs_home_security_locks_hide',
    empty_text: 'No locks found.',
    match: [{ domain: 'lock' }],
  },
  doors: {
    title: 'Doors',
    hide_label: 'wcs_home_security_doors_hide',
    name_source: 'friendly_name',
    empty_text: 'No door or garage entities found.',
    match: [
      { domain: 'binary_sensor', device_class: ['door', 'garage_door', 'opening'] },
      { domain: 'cover', device_class: ['door', 'garage'] },
    ],
  },
  cameras: {
    title: 'Cameras',
    hide_label: 'wcs_home_security_cameras_hide',
    name_source: 'friendly_name',
    empty_text: 'No cameras found.',
    match: [{ domain: 'camera' }],
  },
};
const doorStatus = new Map([
  ['on', ['Open', 'open']], ['open', ['Open', 'open']],
  ['off', ['Closed', 'closed']], ['closed', ['Closed', 'closed']],
  ['opening', ['Opening', 'moving']], ['closing', ['Closing', 'moving']],
  ['unavailable', ['Unavailable', 'neutral']],
]);
const lockTones = new Map([
  ['locked', 'var(--wcs-lock-locked-color, var(--success-color, #2e7d32))'],
  ['unlocked', 'var(--wcs-lock-unlocked-color, var(--error-color, #c62828))'],
  ['jammed', 'var(--wcs-lock-jammed-color, var(--warning-color))'],
]);
const alertBadgeColors = new Map([
  ['unknown', 'var(--wcs-status-unknown-color, var(--error-color, #db4437))'],
  ['unavailable', 'var(--wcs-status-unavailable-color, var(--orange-color, #ff9800))'],
]);
const alertIconPath = 'M10 3H14V14H10V3M10 21V17H14V21H10Z';
const createStyles = () => {
  const style = document.createElement('style');
  style.textContent = styles;
  return style;
};

class WcsDoorTile extends HTMLElement {
  #hass;
  #entityId;
  #nameSource;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    const card = document.createElement('ha-card');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'door-tile';
    button.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('hass-more-info', {
        detail: { entityId: this.#entityId }, bubbles: true, composed: true,
      }));
    });
    this.icon = document.createElement('ha-state-icon');
    this.icon.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.className = 'door-tile-text';
    this.name = document.createElement('span');
    this.name.className = 'door-tile-name';
    this.status = document.createElement('span');
    this.status.className = 'door-tile-status';
    text.append(this.name, this.status);
    button.append(this.icon, text);
    card.append(button);
    this.shadowRoot.append(createStyles(), card);
  }

  setConfig(config) {
    if (!config.entity) throw new Error('A door entity is required.');
    this.#entityId = config.entity;
    this.#nameSource = config.name_source;
    this.#render();
  }

  set hass(hass) {
    this.#hass = hass;
    this.#render();
  }

  getGridOptions() {
    return { columns: 6, rows: 1 };
  }

  #render() {
    if (!this.#entityId) return;
    const entity = this.#hass?.states[this.#entityId];
    const [fallback, tone] = doorStatus.get(entity?.state) ?? ['Unknown', 'neutral'];
    const device = this.#hass?.devices?.[this.#hass?.entities?.[this.#entityId]?.device_id];
    const deviceName = device?.name_by_user || device?.name;
    this.name.textContent = (this.#nameSource === 'device_name' && deviceName)
      || entity?.attributes.friendly_name || this.#entityId;
    this.status.textContent = entity ? this.#hass.formatEntityState?.(entity) || fallback : fallback;
    this.icon.dataset.tone = tone;
    this.icon.hass = this.#hass;
    this.icon.stateObj = entity;
  }
}

class WcsStatusTile extends HTMLElement {
  #hass;
  #entityId;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.card = document.createElement('ha-card');
    this.card.className = 'status-tile';
    const container = document.createElement('ha-tile-container');
    this.icon = document.createElement('ha-tile-icon');
    this.icon.setAttribute('slot', 'icon');
    this.stateIcon = document.createElement('ha-state-icon');
    this.stateIcon.setAttribute('slot', 'icon');
    this.badge = document.createElement('ha-tile-badge');
    this.badge.style.display = 'none';
    const badgeIcon = document.createElement('ha-svg-icon');
    badgeIcon.path = alertIconPath;
    this.badge.append(badgeIcon);
    this.icon.append(this.stateIcon, this.badge);
    const info = document.createElement('ha-tile-info');
    info.setAttribute('slot', 'info');
    this.name = document.createElement('span');
    this.name.slot = 'primary';
    this.name.className = 'primary';
    this.status = document.createElement('span');
    this.status.slot = 'secondary';
    info.append(this.name, this.status);
    container.append(this.icon, info);
    this.card.append(container);
    this.shadowRoot.append(createStyles(), this.card);
    this.card.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('hass-more-info', {
        detail: { entityId: this.#entityId }, bubbles: true, composed: true,
      }));
    });
  }

  setConfig(config) {
    if (!config.entity) throw new Error('An entity is required.');
    this.#entityId = config.entity;
    this.#render();
  }

  set hass(hass) {
    this.#hass = hass;
    this.#render();
  }

  getGridOptions() {
    return { columns: 6, rows: 1 };
  }

  #render() {
    if (!this.#entityId) return;
    const entity = this.#hass?.states[this.#entityId];
    const state = entity?.state ?? 'unavailable';
    const [domain] = this.#entityId.split('.');
    this.name.textContent = entity?.attributes.friendly_name || this.#entityId;
    this.status.textContent = entity ? this.#hass.formatEntityState?.(entity) || state : 'Unavailable';
    this.icon.dataset.domain = domain;
    this.icon.dataset.state = state;
    this.stateIcon.hass = this.#hass;
    this.stateIcon.stateObj = entity;
    this.icon.style.setProperty('--tile-icon-color', lockTones.get(state) ?? '');
    const badgeColor = alertBadgeColors.get(state);
    this.badge.style.display = badgeColor ? '' : 'none';
    if (badgeColor) this.badge.style.setProperty('--tile-badge-background-color', badgeColor);
  }
}

class WcsCameraGrid extends HTMLElement {
  #hass;
  #cards = [];
  #generation = 0;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.grid = document.createElement('div');
    this.grid.className = 'camera-grid';
    this.shadowRoot.append(createStyles(), this.grid);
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
      this.#cards = entities.map((item) => {
        const { entity, name } = typeof item === 'string' ? { entity: item } : item;
        const card = helpers.createCardElement({
          type: 'picture-entity', entity, name, show_name: true, show_state: false,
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
    const sectionConfig = Object.fromEntries(Object.entries(sectionDefaults).map(([key, defaults]) => [
      key, { ...defaults, ...(config?.sections?.[key] ?? {}) },
    ]));
    const automations = [];
    const locksByFloor = new Map();
    const doorsByArea = new Map();
    const cameras = [];
    const name = (id) => hass.states[id].attributes.friendly_name || id;
    const compare = (a, b) => a.localeCompare(b, hass.locale?.language);
    const matches = (id, rules) => {
      const [domain] = id.split('.');
      const deviceClass = hass.states[id].attributes.device_class;
      return (Array.isArray(rules) ? rules : []).some((rule) => {
        if (rule.domain && rule.domain !== domain) return false;
        if (!rule.device_class) return true;
        const classes = Array.isArray(rule.device_class) ? rule.device_class : [rule.device_class];
        return classes.includes(deviceClass);
      });
    };
    const shows = (key, id, labels) => {
      const section = sectionConfig[key];
      if (!section) return false;
      if (section.show_label && !labels.includes(section.show_label)) return false;
      if (section.hide_label && labels.includes(section.hide_label)) return false;
      return matches(id, section.match);
    };

    for (const id of Object.keys(hass.states).sort((a, b) => compare(name(a), name(b)))) {
      const entity = hass.entities?.[id];
      if (entity?.hidden || entity?.entity_category) continue;
      const labels = entity?.labels ?? [];

      if (shows('automations', id, labels)) {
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
      if (shows('cameras', id, labels)) {
        const device = hass.devices?.[entity?.device_id];
        cameras.push({
          entity: id,
          name: sectionConfig.cameras.name_source === 'device_name' ? device?.name_by_user || device?.name : undefined,
        });
      }
      if (shows('doors', id, labels)) {
        const device = hass.devices?.[entity?.device_id];
        const areaId = entity?.area_id ?? device?.area_id;
        const area = hass.areas?.[areaId];
        const key = areaId ?? '';
        if (!doorsByArea.has(key)) doorsByArea.set(key, { area, cards: [] });
        doorsByArea.get(key).cards.push({
          type: 'custom:wcs-door-tile', entity: id, name_source: sectionConfig.doors.name_source,
        });
      }
      if (shows('locks', id, labels)) {
        const device = hass.devices?.[entity?.device_id];
        const area = hass.areas?.[entity?.area_id ?? device?.area_id];
        const floor = hass.floors?.[area?.floor_id];
        const key = area?.floor_id ?? '';
        if (!locksByFloor.has(key)) locksByFloor.set(key, { floor, cards: [] });
        locksByFloor.get(key).cards.push({ type: 'custom:wcs-status-tile', entity: id, grid_options: { columns: 6 } });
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

    const doors = [...doorsByArea.values()].sort((a, b) => {
      if (!a.area) return b.area ? 1 : 0;
      if (!b.area) return -1;
      return compare(a.area.name, b.area.name);
    }).flatMap(({ area, cards }) => [
      { type: 'heading', heading: area?.name ?? 'Other', heading_style: 'subtitle' },
      ...cards,
    ]);

    const cameraCards = cameras.length ? [{ type: 'custom:wcs-camera-grid', entities: cameras }] : [];
    const cardsByKey = { automations, locks, doors, cameras: cameraCards };
    const sectionCards = Object.keys(sectionConfig)
      .filter((key) => key in cardsByKey)
      .map((key) => [key, cardsByKey[key]]);
    return { views: [{
      title: 'Security Monitor', path: 'overview', type: 'sections', max_columns: 4,
      sections: sectionCards
        .filter(([key, cards]) => !hiddenSections.has(key) && (!hideEmptySections || cards.length > 0))
        .map(([key, cards]) => this.section(sectionConfig[key].title ?? key, cards, sectionConfig[key].empty_text ?? '')),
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
customElements.define('wcs-door-tile', WcsDoorTile);
customElements.define('wcs-status-tile', WcsStatusTile);
customElements.define('ll-strategy-dashboard-wcs-home-security', WcsHomeSecurityStrategy);
window.customStrategies ??= [];
window.customStrategies.push({
  type: 'wcs-home-security', strategyType: 'dashboard', name: 'WCS Home Security',
  description: 'Discover locks and camera previews automatically and pin automation shortcuts.',
});
