<!-- Made from kit-sdk by pnpm kit-api: never edited by hand. -->
Components: a block of a module's own, for when no block of the page kit can show it.

A component: components/<name>.js: one kind of block of its own, registered with alphaKit.component('<name>', (data, kit) => node) and used in a page as any block is ({ <name>: data }). It draws with the kit's parts and classes (ak-card, ak-note, ak-open, ak-tone-good…), says where and how big with kit.place() alone, and reaches nothing outside its page. Components are one set for the whole Alpha: any module's page may use any, and a kit's join the set on install (one whose name another already has, with other code, is refused). Use it when no block can show it (a timeline, a seating plan, a pipeline drawn as stages), and no component the Alpha has already fits: its first line a comment saying why.
- name (words): Its name: small letters, digits and dashes, the same as its file.

What its draw is handed:
- kit.el(tag, attrs, children): An element, with its attributes and children; never a style.
- kit.svg(tag, attrs, children): An SVG element.
- kit.fmt(value, unit): A value written as the window writes it.
- kit.money({ amount, currency }): Money written as the window writes it.
- kit.num(value): A value as a number; missing is NaN, never zero.
- kit.plain(value): A value with its source, as the value alone.
- kit.opener(target): The attributes that make a node open, edit and right-click as a row's value does.
- kit.sourceOf(value): Where a value came from, when it says.
- kit.tone(t): The class for good, warn or bad.
- kit.place(node, { width, left, top, height, position, display, gap, … }): Where and how big a node is: its one way to set either, never a colour, font or style.

What kit.place() sets:
- width, height, minWidth, maxWidth, minHeight, maxHeight, left, top, right, bottom, flex, flexBasis, gap, gridColumn, gridRow, gridTemplateColumns, gridTemplateRows: a size: a number of pixels, or px, %, fr, rem, em, auto, repeat(n, 1fr), n / n, span n.
- position: one of relative, absolute.
- display: one of block, flex, grid, inline-block, none.
- flexDirection: one of row, column.
- alignItems: one of start, center, end, stretch, baseline.
- justifyContent: one of start, center, end, space-between.
