# WCS Home Security

A Home Assistant dashboard by **We Create Software**. The package is **WCS Home Security** and the dashboard is displayed as **Security Monitor**. Lock tiles are grouped by floor. A lock tile shows an orange alert badge when the lock is unavailable, and a red alert badge when its state is unknown. Set `--wcs-status-unknown-color` on the dashboard to change the red. Camera previews use Home Assistant Picture Entity cards in a responsive grid. The dashboard discovers entities by the `lock.` and `camera.` domains and skips hidden, configuration, and diagnostic entities.

## Install with HACS

1. Open **HACS** and search for **WCS Home Security**.
2. Select it and click **Download**. The latest release is `v0.5.1`.
3. If the search finds nothing, add the repository first: in **HACS**, open **⋮ → Custom repositories**, add `https://github.com/wecreatesoftware/home-assistant-dashboard-home-security` with the type **Dashboard**. Then repeat step 2.
4. Reload the browser. HACS installs `/local/community/home-assistant-dashboard-home-security/wcs-home-security.js` and adds it as a resource. If **Settings → Dashboards → ⋮ → Resources** has no WCS entry, add `/local/community/home-assistant-dashboard-home-security/wcs-home-security.js?v=0.5.1` as a **JavaScript module**. Enable **Advanced Mode** in your profile if Resources is missing.
5. Go to **Settings → Dashboards → Add dashboard** and select **WCS Home Security** under **Community dashboards**. The suggested title is **Security Monitor**, with a shield-and-house icon. You can override both in the creation form.

## Update with HACS

1. In **HACS**, open **WCS Home Security** and click **Update**.
2. Refresh the browser. Press Ctrl+F5 if the old version still shows.
3. Reload the dashboard after you add or remove devices.

## Manual install (fallback)

Use this when HACS is not available.

1. Download `wcs-home-security.js` from the [releases page](https://github.com/wecreatesoftware/home-assistant-dashboard-home-security/releases) and copy it into `/config/www/wcs-home-security/`. Restart Home Assistant if you just created `www` for the first time.
2. As a Home Assistant administrator, open **Settings → Dashboards → ⋮ → Resources** and add `/local/wcs-home-security/wcs-home-security.js?v=0.5.1` as a **JavaScript module**. Enable **Advanced Mode** in your profile if Resources is missing.
3. Refresh the browser. Go to **Settings → Dashboards → Add dashboard** and select **WCS Home Security** under **Community dashboards**. The suggested title is **Security Monitor**, with a shield-and-house icon. You can override both in the creation form.
4. To update, copy the new `wcs-home-security.js` over the old file, then refresh the browser. For an existing installation, edit its title and icon under **Settings → Dashboards**.

A fresh dashboard needs no copy or paste. The strategy has built-in defaults for every section. To change a section, add `sections` to the strategy config and set only the keys you want. If the picker is unavailable, create a blank dashboard and paste `dashboard.yaml` into its Raw configuration editor.

Open or reload the dashboard after adding or removing devices. It discovers entities again without requiring labels or device names. If an integration exposes multiple visible feeds per camera, each eligible feed gets a preview.

## Optional exclusions

Create these labels under **Settings → Areas, labels & zones → Labels** and apply them to individual entities. Remove a label to show the entity again.

WCS dashboards use `wcs-<dashboard-slug>-<section-slug>-<action>`. `hide` is the action used to exclude an entity from that section. If you tried v0.1.0, rename the old labels if Home Assistant also updates their IDs, or create and apply the new labels below.

| Label name | Label ID expected by the strategy |
| --- | --- |
| `wcs-home-security-locks-hide` | `wcs_home_security_locks_hide` |
| `wcs-home-security-cameras-hide` | `wcs_home_security_cameras_hide` |
| `wcs-home-security-doors-hide` | `wcs_home_security_doors_hide` |

**Doors** shows status tiles for Home Assistant binary sensors with device class `door`, `garage_door`, or `opening`, and covers with class `door` or `garage`. Tiles are grouped by area, with an Other group for entities that have no area. The icon is green when closed, red when open, amber when opening or closing, and gray when unknown or unavailable. Tap a tile or its icon to open Home Assistant's entity details. As an administrator, use the settings gear there to add labels. If a door exposes both a cover and a contact sensor, label either entity to hide the duplicate. By default, empty sections stay visible and show a short message.

## Hide entire sections

In the strategy editor, list the sections you want to hide under `hide_sections`, next to `type`. The available keys are `automations`, `locks`, `doors`, and `cameras`.

```yaml
type: custom:wcs-home-security
hide_empty_sections: false
hide_sections:
  - locks
```

Set `hide_empty_sections: true` to omit sections with no matching entities, including Automations if no automation has opted in. Omit the flag or set it to `false` to show empty sections. The `hide_sections` list hides the named sections regardless of whether they contain entities. In the full dashboard YAML editor, put these settings under `strategy:`.

## Customize sections

Each section has built-in defaults. Set any of them under `sections` to override. Omitted keys keep the default, so an update can add or change defaults without breaking your config. The defaults are:

<!-- defaults:start -->
```yaml
strategy:
  type: custom:wcs-home-security
  sections:
    automations:
      title: Automations
      show_label: wcs_home_security_automations_show
      hide_label: wcs_home_security_automations_hide
      empty_text: Add the `wcs-home-security-automations-show` label to an automation to show it here.
      match:
        - domain: automation
    locks:
      title: Locks
      hide_label: wcs_home_security_locks_hide
      empty_text: No locks found.
      match:
        - domain: lock
    doors:
      title: Doors
      hide_label: wcs_home_security_doors_hide
      name_source: friendly_name
      empty_text: No door or garage entities found.
      match:
        - domain: binary_sensor
          device_class:
            - door
            - garage_door
            - opening
        - domain: cover
          device_class:
            - door
            - garage
    cameras:
      title: Cameras
      hide_label: wcs_home_security_cameras_hide
      name_source: friendly_name
      empty_text: No cameras found.
      match:
        - domain: camera
```
<!-- defaults:end -->

A match rule needs `domain` and, optionally, `device_class` (one value or a list). An entity joins the section when one rule matches. `show_label` makes a section opt-in: only entities with that label appear. `hide_label` removes entities that have it. `empty_text` is the message shown when the section has no cards. The section keys are `automations`, `locks`, `doors`, and `cameras`. Use `hide_sections` to remove one. If a section has no `title`, its key is used as the heading.

The block above is generated from the JS defaults. After you change them, run `npm run sync:readme`. Run `node scripts/sync-readme.mjs --check` to fail when the README and the JS differ.

## Automation shortcuts

Apply the `wcs-home-security-automations-show` label (ID `wcs_home_security_automations_show`) to an automation entity to show a shortcut at the top. Unlabeled automations are omitted. Each shortcut asks for confirmation before triggering and respects the automation's conditions. Until you opt in an automation, the section shows setup instructions.

## Preview dashboard

The preview dashboard shows your local changes before a release. It uses its own files and its own strategy, so it does not touch an installed dashboard.

1. In Home Assistant, create an empty dashboard with the URL `home-security-preview` and the title **Home Security Preview**.
2. From the repo root, sync the preview files to your instance:

   ```bash
   npm run sync:preview -- --ssh <host>
   ```

   The sync copies three files to `/config/www/wcs-home-security-preview/` on the Home Assistant host. It stops with an error and makes no changes when no dashboard with the URL `home-security-preview` exists.
3. Add the resource `/local/wcs-home-security-preview/preview.js` as a **JavaScript module** under **Settings → Dashboards → ⋮ → Resources**.
4. Open the dashboard and set its Raw configuration editor to:

   ```yaml
   strategy:
     type: custom:wcs-home-security-preview
   ```

5. Reload the dashboard. Run the sync after each change, then reload again.

The sync script is not part of the release. It needs Node.js, `ssh` and `tar`. Pass `--identity <file>` when your key is not the default key.

## Compare builds and share feedback

Keep the stock Security dashboard and add **Security Monitor** alongside it. For another test release, replace the resource file and change its version query to the release version. Refresh the browser. Report feedback in [GitHub Issues](https://github.com/wecreatesoftware/home-assistant-dashboard-home-security/issues) with your Home Assistant version, dashboard release, and expected behavior. Redact private details from screenshots. Code suggestions can go through a GitHub pull request.

## Source files

- `wcs-home-security.js` generates the dashboard, supplies its cards, and includes the styles. Install this one file.
- The styles use `--wcs-camera-gap` and `--wcs-camera-radius` for themes.
- `dashboard.yaml` is the optional dashboard setup for the raw YAML editor.
