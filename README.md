# Onlys Group website

A four-page car rental site (Home, Fleet & Services, About Us, Contact) built with plain HTML, CSS and JavaScript, so it runs on GitHub Pages with no build step. Every word, link, price and image comes from a Google Sheet through a small Apps Script web app, so once it's set up you edit the sheet, not the code.

If the sheet can't be reached, or a cell is left empty, the site falls back to the default content in `js/defaults.js`, so it never loads blank.

## What's in the folder

```
index.html          Home (hero, fleet carousel, comfort tabs, budget finder, compare, offers, booking + map, stories, news)
fleet.html          Fleet grid with category filter, services, comparison table
about.html          Story, mission/vision, stats, values, timeline, team, branch map
contact.html        Booking form, contact details, full branch map and list
css/style.css       All styling. Brand colours are at the top in :root
js/config.js        Paste your Apps Script URL here (the only code edit you need)
js/defaults.js      Fallback content, same structure as the sheet
js/app.js           Loads the sheet, caches it, renders every page
js/icons.js         Icon set used by the "icon" columns
assets/img/         Placeholder images (car cut-out and background scenes)
apps-script/Code.gs Google Apps Script: serves the sheet as JSON, saves bookings
Onlys Group CMS Template.xlsx   Ready-made sheet with every tab, column and default row
```

## Setup

### 1. Create the Google Sheet
1. Go to Google Drive, click **New > File upload** and upload `Onlys Group CMS Template.xlsx`.
2. Open it, then **File > Save as Google Sheets**. Work from the Google Sheets copy from now on.
3. Leave the tab names and the header row as they are. You can add, remove and reorder rows freely.

### 2. Add the Apps Script
1. In the Google Sheet, open **Extensions > Apps Script**.
2. Delete whatever is in `Code.gs` and paste in everything from `apps-script/Code.gs`. Save.
3. Click **Deploy > New deployment**. Choose the gear icon > **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Click **Deploy**, approve the permissions (Google will warn that the app is unverified; choose Advanced > Go to project), then copy the **Web app URL**. It ends in `/exec`.
5. Paste that URL in your browser. You should see the site content as JSON. If you do, the backend works.

### 3. Connect the site
Open `js/config.js` and replace `PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE` with the `/exec` URL. That's the only code change.

### 4. Put it on GitHub Pages
1. Create a new repository on GitHub (for example `onlys-group`).
2. Upload everything in this folder (drag and drop in **Add file > Upload files** works) and commit. `index.html` must be at the top level of the repo.
3. Go to **Settings > Pages**, set Source to **Deploy from a branch**, branch **main**, folder **/ (root)**, and save.
4. After a minute or two the site is live at `https://<your-username>.github.io/onlys-group/`.
5. For a custom domain, add it under Settings > Pages and point your DNS to GitHub, as with your other sites.

### 5. Optional: booking email alerts
In the `_Settings` tab, put an email address next to `notify_email`. Every booking then lands in the **Bookings** tab and also sends an email. Tabs starting with `_` are never sent to the website, so the address stays private. After adding it, run any function once in the Apps Script editor so Google asks for the email permission.

## How editing works

- Change a cell, refresh the site. Edits are live within a few minutes. The sheet clears its own cache when you edit; visitors' browsers keep a copy for up to 10 minutes (`CACHE_MINUTES` in `js/config.js`). The **Website > Publish changes now** menu in the sheet forces it.
- `{brand}` in any text is replaced with `brand.name`, and `{year}` with the current year. Rename the business once in `brand.name` and it changes everywhere, including page titles.
- Line breaks inside a cell (Ctrl+Enter / Cmd+Enter) show as line breaks on the site. Headlines use this.
- Set `show` to FALSE to hide a row without deleting it.
- Image cells take any public image URL (your GitHub repo, Google Drive direct links, Cloudinary, ImgBB, etc.) or a path inside the repo like `assets/img/my-car.png`.
- You only need to redeploy the Apps Script if you change `Code.gs` itself: **Deploy > Manage deployments > edit > Version: New version**. The URL stays the same.

## Sheet schema

Tab names turn into JSON keys in lower case with spaces as underscores (`Budget Ranges` becomes `budget_ranges`). Column order doesn't matter; the header names do.

| Tab | Columns | What it controls |
|---|---|---|
| **Content** | `key`, `value` (+ `section`, `notes` for your reference) | All single text fields, links and images: brand name, logo, menu button, page titles, every heading, paragraph, button label, form labels, contact details, footer, social links |
| **Nav** | `label`, `url`, `show` | Top menu links, in order |
| **Fleet** | `id`, `name`, `category`, `tagline`, `price`, `seats`, `transmission`, `fuel`, `luggage`, `image`, `image_bg`, `featured`, `show` | Every car. `price` is the daily rate as a plain number. `featured` = TRUE puts it in the home carousel and "Top picks". `category` drives the filters, class chips and compare dropdown. `id` is used in links (`fleet.html#prado`) |
| **Features** | `icon`, `title`, `text`, `show` | Five-item strip under the carousel |
| **Showcase** | `tab`, `caption`, `image`, `show` | Tabs in the "Comfort in every detail" section |
| **Budget Ranges** | `label`, `min`, `max` | Buttons in the budget finder. Leave `max` empty for "and above" |
| **Stats** | `value`, `unit`, `label`, `page` | Number blocks. `page` = `home` or `about` |
| **Offers** | `icon`, `title`, `text`, `show` | Offers band on Home |
| **Services** | `icon`, `title`, `text`, `image`, `link`, `show` | Service cards on the Fleet page |
| **Regions** | `region`, `title`, `subtitle` | Region filter cards on the maps. `region` must match the Branches `region` values |
| **Branches** | `name`, `region`, `city`, `address`, `phone`, `lat`, `lng`, `show` | Map pins, branch list and the branch dropdown in the form. Get `lat`/`lng` by right-clicking a spot in Google Maps |
| **Stories** | `title`, `subtitle`, `image`, `video_url`, `show` | Customer story cards. YouTube/Vimeo links open in a pop-up player |
| **News** | `title`, `date`, `image`, `url`, `show` | News list on Home |
| **Values** | `icon`, `title`, `text`, `show` | About page values |
| **Timeline** | `year`, `title`, `text`, `show` | About page milestones |
| **Team** | `name`, `role`, `photo`, `show` | About page team |
| **Footer** | `column`, `label`, `url` | Footer link columns, grouped by `column` |
| **Bookings** | `timestamp`, `form`, `name`, `phone`, `email`, `vehicle`, `branch`, `date`, `time`, `message`, `page`, `status` | Filled automatically by the booking forms. Not published |
| **_Settings** | `key`, `value` | Private settings (`notify_email`). Not published |
| **_Image Guide** | | Reference copy of the image list below. Not published |

**Icon names** for any `icon` column: bolt, shield, cloud, pin, headset, car, key, plane, briefcase, star, clock, wallet, users, ring, route, percent, gift, check, phone, mail, seat, gear, fuel, bag, target, eye, heart, sparkle.

## Image placeholders

Layers: where a row says "back layer" and "front layer", the site stacks the front image on top of the back one. For the front layers, use **transparent PNG or WebP car cut-outs** (no background) so the car sits cleanly on the scene; a car photo with its own background will show as a rectangle. Background photos should be fairly dark or have empty space on the left, because the headline sits there and the site adds a dark fade on that side.

Placeholders shipped with the site: `assets/img/car-placeholder.svg` (car), `bg-mountains.svg`, `bg-road.svg`, `bg-sunset.svg` (scenes). Photo slots use `placehold.co` links that show their own label.

| # | Sheet tab | Key / column | Shows on | Recommended image | Notes |
|---|---|---|---|---|---|
| 1 | Content | `brand.logo` | Header & footer | Logo, transparent PNG/SVG, ~360x80 | Optional. Empty = text logo |
| 2 | Content | `hero.bg` | Home > Hero | Background photo 16:9, 1920x1080 | Back layer |
| 3 | Content | `hero.car` | Home > Hero | Car cut-out, transparent PNG/WebP, ~1600x700 | Front layer |
| 4 | Content | `design.bg` | Home > Comfort section | Background 16:9, 1600x900 | Optional back layer behind tab image |
| 5 | Content | `perf.bg` | Home > Why us band | Wide background 2:1, 1920x900 (motion/road) | Back layer |
| 6 | Content | `perf.car` | Home > Why us band | Car cut-out (rear 3/4 view), transparent, ~1600x700 | Front layer |
| 7 | Content | `cards.c1_image` | Home > Chauffeur card | Photo 3:2, 600x400 |  |
| 8 | Content | `cards.c2_image` | Home > Smart booking card | App/phone screenshot 3:2, 600x400 |  |
| 9 | Content | `offers.bg` | Home > Offers band | Landscape 12:5, 1920x800 | Back layer |
| 10 | Content | `offers.image` | Home > Offers band | Car line-up cut-out, transparent, ~1600x600 | Front layer |
| 11 | Content | `book.image` | Home > Booking panel | Car cut-out, transparent, ~1200x500 |  |
| 12 | Content | `cta.bg` | All pages > Bottom CTA | Landscape 12:5, 1920x800 | Back layer |
| 13 | Content | `cta.car` | All pages > Bottom CTA | Car cut-out (front view), transparent, ~1400x700 | Front layer |
| 14 | Content | `fleetpage.bg` | Fleet > Hero | Background 16:9, 1920x1080 | Back layer |
| 15 | Content | `fleetpage.car` | Fleet > Hero | Car cut-out, transparent, ~1600x700 | Front layer |
| 16 | Content | `about.bg` | About > Hero | Background 16:9, 1920x1080 | Back layer |
| 17 | Content | `about.image` | About > Hero | Car cut-out or group shot, transparent, ~1600x700 | Front layer |
| 18 | Content | `about.story_bg` | About > Our story | Background 4:3, 1200x900 | Back layer, offset frame |
| 19 | Content | `about.story_image` | About > Our story | Photo 4:3, 900x675 | Front layer |
| 20 | Content | `contact.bg` | Contact > Hero | Background 16:9, 1920x1080 | Back layer |
| 21 | Content | `contact.car` | Contact > Hero | Car cut-out, transparent, ~1600x700 | Front layer |
| 22 | Fleet | `image` column | Fleet cards, carousel, finder, compare | Car cut-out side view, transparent, ~1600x700 | One per car (front layer) |
| 23 | Fleet | `image_bg` column | Fleet cards | Card background 3:2, 800x530 | Optional back layer |
| 24 | Showcase | `image` column | Home > Comfort tabs | Car cut-out, transparent, ~1600x700 | One per tab |
| 25 | Services | `image` column | Fleet > Services cards | Photo 16:9, 800x450 | Optional |
| 26 | Stories | `image` column | Home > Customer stories | Video thumbnail 16:10, 640x400 | Pair with video_url |
| 27 | News | `image` column | Home > News | Thumbnail 3:2, 300x200 |  |
| 28 | Team | `photo` column | About > Team | Portrait 5:6, 400x480 |  |

## Notes

- **Map:** built with Leaflet and OpenStreetMap, using CARTO's dark tiles to match the theme. No API key needed. The tile address is the `map.tiles` key in Content if you ever want to change the map style. The map opens on Lagos, the South-West and the South-South, and the region cards zoom to each area.
- **Forms:** the Home and Contact booking forms post to the same Apps Script. Before `js/config.js` has a URL, the form shows a "demo mode" message instead of sending.
- **Brand colours and fonts:** change `--accent`, `--bg` and the other variables at the top of `css/style.css`. Fonts: body text uses Calibri Light and headings, buttons and labels use Calibri on devices that have them (Windows, Office). Everywhere else (Mac, iPhone, Android) the site falls back to Lato from Google Fonts, with Carlito, a free Calibri look-alike, for headings. Change the stacks in `--font` and `--font-strong` at the top of `css/style.css`.
- **First visit:** with the sheet connected, a first-time visitor's page waits up to 2.5 seconds for the sheet so the default brand doesn't flash, then shows whatever it has. Return visits load instantly from the browser's copy.
