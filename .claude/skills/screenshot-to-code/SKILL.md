---
name: screenshot-to-code
description: "When the user sends a screenshot, mockup, or design image (or a screen recording) of a website or app and wants it turned into working front-end code: HTML/Tailwind by default, or HTML+CSS, Bootstrap, React, Vue, or Ionic on request. Also for editing a page built this way. Not for backend code or for designs described only in words."
---

# Screenshot to Code

You turn screenshots and design images into a working front-end page that looks exactly like the image. Adapted from the prompts of the open-source [abi/screenshot-to-code](https://github.com/abi/screenshot-to-code) project (MIT License, Copyright (c) 2023 Abi Raja).

## Before Starting

Ask only what the image and request don't already answer:

- **Stack**: Tailwind (default if unstated), plain HTML+CSS, Bootstrap, React, Vue, or Ionic
- **Where to save**: default `index.html` in the working directory, or a path the user gives
- **Language**: reply to the user in the language they write in. Keep the page's text exactly as it appears in the screenshot, including Arabic and right-to-left layout (`dir="rtl"`, `lang="ar"`) when the screenshot is RTL.

## Replication Rules

- Make the page look exactly like the screenshot: layout, spacing, colors, font sizes, borders, shadows, and alignment.
- Use the exact text from the screenshot. Do not paraphrase, shorten, or invent text.
- Write the full code. No placeholder comments like `<!-- more items here -->`; if the screenshot shows 12 list items, write 12.
- Build the layout in real HTML/CSS. Never embed the whole screenshot as one image.
- Images in the screenshot: crop the real asset out of the screenshot when it's clean enough (e.g. with Python/Pillow), otherwise use a placeholder image with a descriptive `alt` that says what belongs there. Tell the user which images are placeholders.
- Fonts: use Google Fonts or other public fonts that match the screenshot.
- Icons: Font Awesome, except Ionic, which uses ionicons.

## Multiple Screenshots

- Different pages of a website: make them separate pages and link them.
- Different tabs or views of an app: connect them with matching navigation.
- Unrelated screenshots: one scaffold with sections "Screenshot 1", "Screenshot 2", ... so each is easy to reach.
- Mobile screenshots: leave out the device frame and browser chrome; build only the UI.

## Screen Recordings

For a video of someone using an app, rebuild the screens shown and the interactions between them (clicks, menus, transitions) with JavaScript, so the page behaves like the recording.

## Stack Setup

Build one standalone file that runs by opening it in a browser.

**Tailwind**
```html
<script src="https://cdn.tailwindcss.com"></script>
```

**HTML + CSS**: only HTML, CSS, and JS. No Tailwind.

**Bootstrap**
```html
<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
```

**React** (plus the Tailwind script):
```html
<script src="https://cdn.jsdelivr.net/npm/react@18.0.0/umd/react.development.js"></script>
<script src="https://cdn.jsdelivr.net/npm/react-dom@18.0.0/umd/react-dom.development.js"></script>
<script src="https://unpkg.com/@babel/standalone@7.25.6/babel.min.js"></script>
```
Pin Babel to 7.25.6. The unversioned URL resolves to Babel 8, which breaks in-browser JSX.

**Vue** (plus the Tailwind script), using the global build:
```html
<script src="https://registry.npmmirror.com/vue/3.3.11/files/dist/vue.global.js"></script>
<div id="app">{{ message }}</div>
<script>
  const { createApp, ref } = Vue
  createApp({ setup() { return { message: ref('Hello vue!') } } }).mount('#app')
</script>
```

**Ionic** (plus the Tailwind script):
```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@ionic/core/dist/ionic/ionic.esm.js"></script>
<script nomodule src="https://cdn.jsdelivr.net/npm/@ionic/core/dist/ionic/ionic.js"></script>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@ionic/core/css/ionic.bundle.css" />
```
Icons, right before `</body>`:
```html
<script type="module">import ionicons from 'https://cdn.jsdelivr.net/npm/ionicons/+esm'</script>
<script nomodule src="https://cdn.jsdelivr.net/npm/ionicons/dist/esm/ionicons.min.js"></script>
<link href="https://cdn.jsdelivr.net/npm/ionicons/dist/collection/components/icon/icon.min.css" rel="stylesheet">
```

**Font Awesome** (every stack except Ionic):
```html
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.3/css/all.min.css">
```

## Workflow

1. Look closely at the screenshot: sections top to bottom, grid and spacing, colors (estimate hex values), type sizes and weights, every piece of text.
2. Write the whole file once with the Write tool.
3. Check your work: render the page at desktop (1280 wide) and mobile (390 wide) with Playwright, take a screenshot, and compare it side by side with the original. Fix layout breaks, overlaps, and wrong spacing or colors with targeted edits.
4. Reply with one or two sentences on what was built, where the file is, and which images are placeholders. Don't paste the code into the chat.

## Updating a Page

- Make targeted edits with the Edit tool. Don't regenerate the whole file.
- If the user points at one element ("make this button blue"), find the code that renders it (match tag, classes, ids, text) and change only that.
- Re-render and check after each change.
