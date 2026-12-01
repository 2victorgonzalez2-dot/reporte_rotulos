# Add a Shape or Line to a Map

The Maps Static API allows you to overlay lines (polylines) and shapes
(polygons) onto a static map image using the `path` URL parameter.

## Prerequisites

Before adding a shape or line, ensure you have configured a basic Maps Static
API request URL:

-   Base URL: `https://maps.googleapis.com/maps/api/staticmap`
-   Required parameters: `size` (e.g., `512x512`) and `key` (`YOUR_API_KEY`).
-   Note on positioning: While `center` and `zoom` are normally required, they
    become optional if you provide a `path` parameter. If omitted, the Maps
    Static API will automatically calculate the implicit center and zoom level
    to fit the path.

## The `path` Parameter Syntax

The `path` parameter takes a set of style descriptors followed by two or more
locations (or an encoded polyline), all separated by the pipe character (`|`,
which must be URL-encoded as `%7C` in the final request):

```
path=pathStyles|pathLocation1|pathLocation2|...
```

> **Important:** Because both style information and point information are
> delimited via the pipe character, style descriptors **must** appear first in
> any `path` declaration. Once the Maps Static API server encounters a location
> in the path descriptor, all subsequent parameters in that `path` are assumed
> to be locations. To draw multiple distinct paths with different styles, append
> multiple `path` parameters to the URL.

### 1. Define Path Styles (Optional)

Style descriptors are key-value pairs (`key:value`) separated by the pipe
character (`|`).

*   `weight`: (Optional) Specifies the thickness of the path stroke in pixels.
    Defaults to `5`.
*   `color`: (Optional) Specifies the stroke color as a 24-bit hex value (e.g.,
    `color:0xFFFFCC`), a 32-bit hex value including alpha transparency (e.g.,
    `color:0xFFFFCCFF`), or a predefined color from the set: `{black, brown,
    green, purple, yellow, blue, gray, orange, red, white}`.
    *   *Transparency:* In 32-bit hex values, the last two characters specify
        the 8-bit alpha transparency value, ranging from `00` (completely
        transparent) to `FF` (completely opaque). Default opacity is 50%.
*   `fillcolor`: (Optional) Indicates that the path marks off a polygonal area
    and specifies the fill color (24-bit or 32-bit hex, or predefined color
    name) to overlay within that area.
    *   *Closing Polygons:* The locations following `fillcolor` do not need to
        be a closed loop; the server automatically joins the first and last
        points to fill the area. However, the exterior **stroke** will *not* be
        closed unless you explicitly provide the same beginning and end
        location.
*   `geodesic`: (Optional) Boolean (`true` or `false`). When `true`, the path is
    interpreted as a geodesic line that follows the curvature of the earth. When
    `false`, it renders as a straight line in screen space. Defaults to `false`.

### 2. Specify Path Points

You must provide two or more points to draw a path. Points can be specified in
three ways:

1.  **Latitude/Longitude pairs:** Comma-separated numerals with up to 6 decimal
    places (e.g., `40.737102,-73.990318`).
2.  **Addresses:** URL-encoded location strings (e.g.,
    `8th+Avenue+%26+34th+St,New+York,NY`).
    *   *Geocoding Limit:* Requests using human-readable address strings are
        limited to a maximum of **15 geocoded locations** across the entire
        request.
3.  **Encoded Polylines:** A compressed string of coordinates prefixed with
    `enc:` (e.g., `enc:_fisIp~u|U}`).

--------------------------------------------------------------------------------

## Implementation Examples

> **Note:** Always URL-encode special characters (such as replacing `|` with
> `%7C`) before embedding the URL in an `<img>` tag or making an HTTP request.

### Example 1: Add a Line (Polyline)

This example draws a solid red line (`color:0xff0000ff`) with a thickness of 5
pixels (`weight:5`) connecting four latitude/longitude coordinates in Manhattan.
`center` and `zoom` are omitted to allow the map to automatically fit the line.

**Unencoded `path` parameter:**

```text
path=color:0xff0000ff|weight:5|40.737102,-73.990318|40.749825,-73.987963|40.752946,-73.987384|40.755823,-73.986397
```

**HTML Implementation:**

```html
<img
  alt="Map showing a red polyline in Manhattan"
  src="https://maps.googleapis.com/maps/api/staticmap?size=512x512&path=color:0xff0000ff%7Cweight:5%7C40.737102,-73.990318%7C40.749825,-73.987963%7C40.752946,-73.987384%7C40.755823,-73.986397&key=YOUR_API_KEY&signature=YOUR_SIGNATURE&solution_id=gmp_git_agentskills_v1"
/>
```

### Example 2: Add a Shape (Polygon)

To draw a filled shape, include the `fillcolor` style descriptor. In this
example, the border stroke is made completely transparent (`color:0x00000000`)
and the interior is filled with yellow at ~20% opacity (`fillcolor:0xFFFF0033`),
using street intersections as the vertices.

**Unencoded `path` parameter:**

```text
path=color:0x00000000|weight:5|fillcolor:0xFFFF0033|8th+Avenue+%26+34th+St,New+York,NY|8th+Avenue+%26+42nd+St,New+York,NY|Park+Ave+%26+42nd+St,New+York,NY|Park+Ave+%26+34th+St,New+York,NY
```

**HTML Implementation:**

```html
<img
  alt="Map showing a yellow polygonal area in Manhattan"
  src="https://maps.googleapis.com/maps/api/staticmap?size=512x512&path=color:0x00000000%7Cweight:5%7Cfillcolor:0xFFFF0033%7C8th+Avenue+%26+34th+St,New+York,NY%7C8th+Avenue+%26+42nd+St,New+York,NY%7CPark+Ave+%26+42nd+St,New+York,NY%7CPark+Ave+%26+34th+St,New+York,NY&key=YOUR_API_KEY&signature=YOUR_SIGNATURE&solution_id=gmp_git_agentskills_v1"
/>
```

### Example 3: Add a Line or Shape Using an Encoded Polyline

For complex paths or polygons with many vertices, use an encoded polyline
prefixed with `enc:` to keep the URL under the 16,384-character limit.

**Unencoded `path` parameter (Polygon with Encoded Polyline):**

```text
path=fillcolor:0xAA000033|color:0xFFFFFF00|enc:}zswFtikbMjJzZ|RdPfZ}DxWvBjWpF~IvJnEvBrMvIvUpGtQpFhOQdKpz@bIx{A|PfYlvApz@bl@tcAdTpGpVwQtX}i@|Gen@lCeAda@bjA`q@v}@rfAbjA|EwBpbAd_@he@hDbu@uIzWcWtZoTdImTdIwu@tDaOXw_@fc@st@~VgQ|[uPzNtA`LlEvHiYyLs^nPhCpG}SzCNwHpz@cEvXg@bWdG`]lL~MdTmEnCwJ[iJhOae@nCm[`Aq]qE_pAaNiyBuDurAuB}}Ay`@|EKv_@?|[qGji@lAhYyH`@Xiw@tBerAs@q]jHohAYkSmW?aNoaAbR}LnPqNtMtIbRyRuDef@eT_z@mW_Nm|B~j@zC~hAyUyJ_U{Z??cPvg@}s@sHsc@_z@cj@kp@YePoNyYyb@_iAyb@gBw^bOokArcA}GwJuzBre@i\tf@sZnd@oElb@hStW{]vv@??kz@~vAcj@zKa`Atf@uQj_Aee@pU_UrcA
```

**HTML Implementation:**

```html
<img
  alt="Map showing a polygonal area in Brooklyn using an encoded polyline"
  src="https://maps.googleapis.com/maps/api/staticmap?size=400x400&center=40.653279,-73.959816&zoom=11&path=fillcolor%3A0xAA000033%7Ccolor%3A0xFFFFFF00%7Cenc%3A%7DzswFtikbMjJzZ%7CRdPfZ%7DDxWvBjWpF~IvJnEvBrMvIvUpGtQpFhOQdKpz%40bIx%7BA%7CPfYlvApz%40bl%40tcAdTpGpVwQtX%7Di%40%7CGen%40lCeAda%40bjA%60q%40v%7D%40rfAbjA%7CEwBpbAd_%40he%40hDbu%40uIzWcWtZoTdImTdIwu%40tDaOXw_%40fc%40st%40~VgQ%7C%5BuPzNtA%60LlEvHiYyLs%5EnPhCpG%7DSzCNwHpz%40cEvXg%40bWdG%60%5DlL~MdTmEnCwJ%5BiJhOae%40nCm%5B%60Aq%5DqE_pAaNiyBuDurAuB%7D%7DAy%60%40%7CEKv_%40%3F%7C%5BqGji%40lAhYyH%60%40Xiw%40tBerAs%40q%5DjHohAYkSmW%3FaNoaAbR%7DLnPqNtMtIbRyRuDef%40eT_z%40mW_Nm%7CB~j%40zC~hAyUyJ_U%7BZ%3F%3FcPvg%40%7Ds%40sHsc%40_z%40cj%40kp%40YePoNyYyb%40_iAyb%40gBw%5EbOokArcA%7DGwJuzBre%40i%5Ctf%40sZnd%40oElb%40hStW%7B%5Dvv%40%3F%3Fkz%40~vAcj%40zKa%60Atf%40uQj_Aee%40pU_UrcA&key=YOUR_API_KEY&signature=YOUR_SIGNATURE&solution_id=gmp_git_agentskills_v1"
/>
```

### Example 4: Programmatic URL Construction (JavaScript)

When building URLs dynamically, ensure pipe characters (`|`) and special
characters within addresses or encoded polylines are properly URL-encoded.

```javascript
function generateStaticMapWithPath(apiKey) {
  const baseUrl = "https://maps.googleapis.com/maps/api/staticmap";

  const styles = [
    "color:0x0000ff80", // Blue with 50% opacity
    "weight:4",
    "fillcolor:0x00ff0033" // Green fill with ~20% opacity
  ];

  const locations = [
    "40.737102,-73.990318",
    "40.749825,-73.987963",
    "40.752946,-73.987384",
    "40.737102,-73.990318" // Explicitly repeat first point to close the stroke
  ];

  // Combine styles and locations with the pipe separator
  const pathDescriptor = [...styles, ...locations].join("|");

  const params = new URLSearchParams({
    size: "512x512",
    path: pathDescriptor, // URLSearchParams automatically encodes '|' to '%7C'
    key: apiKey,
    solution_id: "gmp_git_agentskills_v1"
  });

  return `${baseUrl}?${params.toString()}`;
}
```
