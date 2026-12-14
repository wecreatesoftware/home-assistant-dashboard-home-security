# WCS Home Security

A Home Assistant dashboard by **We Create Software**. The package is **WCS Home Security** and the dashboard is displayed as **Security Monitor**. Lock tiles are grouped by floor. Camera previews use Home Assistant Picture Entity cards in a responsive grid. The dashboard discovers entities by the `lock.` and `camera.` domains and skips hidden, configuration, and diagnostic entities.

## Install the test release

1. Download the GitLab test release archive and extract it. Copy `wcs-home-security.js` and `wcs-home-security.css` into the same `/config/www/wcs-home-security/` directory. Restart Home Assistant if you just created `www` for the first time.
2. As a Home Assistant administrator, open **Settings → Dashboards → ⋮ → Resources** and add `/local/wcs-home-security/wcs-home-security.js?v=0.4.2` as a **JavaScript module**. Enable **Advanced Mode** in your profile if Resources is missing.
3. Refresh the browser. Go to **Settings → Dashboards → Add dashboard** and select **WCS Home Security** under **Community dashboards**. The suggested title is **Security Monitor**, with a shield-and-house icon. You can override both in the creation form. If the picker is unavailable, create a blank dashboard and paste `dashboard.yaml` into its Raw configuration editor. For an existing installation, edit its title and icon under **Settings → Dashboards**.

Open or reload the dashboard after adding or removing devices. It discovers entities again without requiring labels or device names. If an integration exposes multiple visible feeds per camera, each eligible feed gets a preview.

## Optional exclusions

Create these labels under **Settings → Areas, labels & zones → Labels** and apply them to individual entities. Remove a label to show the entity again.

WCS dashboards use `wcs-<dashboard-slug>-<section-slug>-<action>`. `hide` is the action used to exclude an entity from that section. If you tried v0.1.0, rename the old labels if Home Assistant also updates their IDs, or create and apply the new labels below.

| Label name | Label ID expected by the strategy |
| --- | --- |
| `wcs-home-security-locks-hide` | `wcs_home_security_locks_hide` |
| `wcs-home-security-cameras-hide` | `wcs_home_security_cameras_hide` |
| `wcs-home-security-doors-hide` | `wcs_home_security_doors_hide` |

**Doors & Garage** shows status tiles for Home Assistant binary sensors with device class `door`, `garage_door`, or `opening`, and covers with class `door` or `garage`. Closed is green, open is red, opening or closing is amber, and unknown or unavailable uses the secondary text color. Tap a tile or its icon to open Home Assistant's entity details. As an administrator, use the settings gear there to add labels. If a door exposes both a cover and a contact sensor, label either entity to hide the duplicate. By default, empty sections stay visible and show a short message.

## Hide entire sections

In the strategy editor, list the sections you want to hide under `hide_sections`, next to `type`. The available keys are `automations`, `locks`, `doors`, and `cameras`.

```yaml
type: custom:wcs-home-security
hide_empty_sections: false
hide_sections:
  - locks
```

Set `hide_empty_sections: true` to omit sections with no matching entities, including Automations if no automation has opted in. Omit the flag or set it to `false` to show empty sections. The `hide_sections` list hides the named sections regardless of whether they contain entities. In the full dashboard YAML editor, put these settings under `strategy:`.

## Automation shortcuts

Apply the `wcs-home-security-automations-show` label (ID `wcs_home_security_automations_show`) to an automation entity to show a shortcut at the top. Unlabeled automations are omitted. Each shortcut asks for confirmation before triggering and respects the automation's conditions. Until you opt in an automation, the section shows setup instructions.

## Compare builds and share feedback

Keep the stock Security dashboard and add **Security Monitor** alongside it. For another test release, replace both resource files and change the JavaScript resource's version query to the release version. Refresh the browser. Report feedback in GitLab Issues with your Home Assistant version, dashboard release, and expected behavior. Redact private details from screenshots. Code suggestions can go through a GitLab merge request.

## Source files

- `wcs-home-security.js` generates the dashboard and supplies its camera grid card.
- `wcs-home-security.css` controls the camera layout and exposes `--wcs-camera-gap` and `--wcs-camera-radius` for themes.
- `dashboard.yaml` is the optional dashboard setup for the raw YAML editor.
