// Generated from the previous editor's toolbox presets. Do not edit.
export interface ToolboxPreset { component: string; category: string; label: string; description: string; snippet: string }

export const TOOLBOX_PRESETS: readonly ToolboxPreset[] = [
 {
  "component": "Container",
  "category": "Layout",
  "label": "Section",
  "description": "A full-width strip of the page with built-in padding.",
  "snippet": "<section class=\"bg-base-100 text-base-content w-full flex flex-col items-center py-space-lg px-container-x\"><div class=\"gap-space-md max-w-page mx-auto flex w-full flex-col\"></div></section>"
 },
 {
  "component": "Container",
  "category": "Layout",
  "label": "Row",
  "description": "Lay things side-by-side in a row.",
  "snippet": "<div class=\"flex flex-row flex-wrap gap-space-md items-start min-w-0 w-full\"></div>"
 },
 {
  "component": "Container",
  "category": "Layout",
  "label": "Column",
  "description": "Stack things on top of each other in a column.",
  "snippet": "<div class=\"flex flex-col gap-space-md w-full\"></div>"
 },
 {
  "component": "Container",
  "category": "Components",
  "label": "Badge",
  "description": "A tiny pill for tags, status, or labels.",
  "snippet": "<div class=\"badge badge-primary font-medium self-start\"><div>New</div></div>"
 },
 {
  "component": "Container",
  "category": "Components",
  "label": "Avatar",
  "description": "A round photo for profile or team headshots.",
  "snippet": "<div class=\"w-16 h-16 rounded-full overflow-hidden shrink-0\"></div>"
 },
 {
  "component": "Container",
  "category": "Components",
  "label": "Alert",
  "description": "A coloured banner that says 'heads up'.",
  "snippet": "<div class=\"alert alert-info flex flex-row items-center gap-space-xs w-full\"><div><span class=\"shrink-0\"><svg xmlns=\"http://www.w3.org/2000/svg\" width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><line x1=\"12\" y1=\"8\" x2=\"12\" y2=\"12\"/><line x1=\"12\" y1=\"16\" x2=\"12.01\" y2=\"16\"/></svg></span></div><div><span>This is an important message for your visitors.</span></div></div>"
 },
 {
  "component": "Container",
  "category": "Components",
  "label": "Stat",
  "description": "A big number with a label underneath.",
  "snippet": "<div class=\"flex flex-col items-center gap-space-xs text-center\"><div class=\"font-heading text-primary text-4xl font-bold\">2,400+</div><div class=\"text-base-content/60 text-sm\">Happy Customers</div></div>"
 },
 {
  "component": "Container",
  "category": "Interactive",
  "label": "Modal",
  "description": "A pop-up window that opens when something is clicked.",
  "snippet": "<div class=\"contents\"><button class=\"btn btn-primary rounded-box px-space-md py-space-xs min-h-12 font-semibold\" commandfor=\"modal-jwtddj\" command=\"show-popover\" type=\"button\">Open Modal</button><div class=\"fixed top-0 left-0 z-[1200] hidden h-screen w-screen flex-col items-center justify-center bg-black/50 px-4 py-4\" id=\"modal-jwtddj\" commandfor=\"modal-jwtddj\" command=\"hide-popover\" popover=\"manual\"><div class=\"gap-container px-container-x py-container-y bg-base-100 rounded-box relative flex w-full max-w-lg flex-col shadow-xl\" onclick=\"event.stopPropagation()\"><h3 class=\"text-xl font-bold font-heading\">Modal Title</h3><p class=\"text-base-content/80\">Your modal content goes here.</p><button class=\"btn btn-primary rounded-box px-space-md py-space-xs min-h-12 self-end font-semibold\" commandfor=\"modal-jwtddj\" command=\"hide-popover\" type=\"button\">Got it</button></div></div></div>"
 },
 {
  "component": "Container",
  "category": "Interactive",
  "label": "Tabs",
  "description": "Tabs you click to switch between sections.",
  "snippet": "<div class=\"flex flex-col w-full\"><div class=\"border-base-300 flex flex-row gap-0 border-b\"><button class=\"text-base-content rounded-none border-b-2 border-transparent px-4 py-2 text-sm font-medium cursor-pointer\" data-tab-target=\"tab-ds336m-0\" data-tab-of=\"tabs-ds336m\" data-state-set=\"tabs-ds336m:tab-ds336m-0\" data-state-class=\"tabs-ds336m=tab-ds336m-0=>border-primary text-primary\" type=\"button\" data-ph-actions=\"[{&quot;type&quot;:&quot;show-hide&quot;,&quot;target&quot;:&quot;tab-ds336m-0&quot;,&quot;direction&quot;:&quot;tab&quot;,&quot;trigger&quot;:&quot;click&quot;,&quot;method&quot;:&quot;class&quot;,&quot;group&quot;:&quot;tabs-ds336m&quot;},{&quot;type&quot;:&quot;set-state&quot;,&quot;key&quot;:&quot;tabs-ds336m&quot;,&quot;kind&quot;:&quot;selection&quot;,&quot;value&quot;:&quot;tab-ds336m-0&quot;,&quot;trigger&quot;:&quot;click&quot;}]\">Overview</button><button class=\"text-base-content rounded-none border-b-2 border-transparent px-4 py-2 text-sm font-medium cursor-pointer\" data-tab-target=\"tab-ds336m-1\" data-tab-of=\"tabs-ds336m\" data-state-set=\"tabs-ds336m:tab-ds336m-1\" data-state-class=\"tabs-ds336m=tab-ds336m-1=>border-primary text-primary\" type=\"button\" data-ph-actions=\"[{&quot;type&quot;:&quot;show-hide&quot;,&quot;target&quot;:&quot;tab-ds336m-1&quot;,&quot;direction&quot;:&quot;tab&quot;,&quot;trigger&quot;:&quot;click&quot;,&quot;method&quot;:&quot;class&quot;,&quot;group&quot;:&quot;tabs-ds336m&quot;},{&quot;type&quot;:&quot;set-state&quot;,&quot;key&quot;:&quot;tabs-ds336m&quot;,&quot;kind&quot;:&quot;selection&quot;,&quot;value&quot;:&quot;tab-ds336m-1&quot;,&quot;trigger&quot;:&quot;click&quot;}]\">Features</button><button class=\"text-base-content rounded-none border-b-2 border-transparent px-4 py-2 text-sm font-medium cursor-pointer\" data-tab-target=\"tab-ds336m-2\" data-tab-of=\"tabs-ds336m\" data-state-set=\"tabs-ds336m:tab-ds336m-2\" data-state-class=\"tabs-ds336m=tab-ds336m-2=>border-primary text-primary\" type=\"button\" data-ph-actions=\"[{&quot;type&quot;:&quot;show-hide&quot;,&quot;target&quot;:&quot;tab-ds336m-2&quot;,&quot;direction&quot;:&quot;tab&quot;,&quot;trigger&quot;:&quot;click&quot;,&quot;method&quot;:&quot;class&quot;,&quot;group&quot;:&quot;tabs-ds336m&quot;},{&quot;type&quot;:&quot;set-state&quot;,&quot;key&quot;:&quot;tabs-ds336m&quot;,&quot;kind&quot;:&quot;selection&quot;,&quot;value&quot;:&quot;tab-ds336m-2&quot;,&quot;trigger&quot;:&quot;click&quot;}]\">Pricing</button></div><div class=\"gap-container px-container-x py-container-y flex flex-col\" id=\"tab-ds336m-0\" data-tab-group=\"tabs-ds336m\" data-state-set=\"tabs-ds336m:tab-ds336m-0\" data-state-on=\"load\"><div>Overview content goes here. This is the first tab panel, visible by default.</div></div><div class=\"gap-container px-container-x py-container-y flex flex-col hidden\" id=\"tab-ds336m-1\" data-tab-group=\"tabs-ds336m\"><div>Features content goes here. This panel is hidden until Tab 2 is clicked.</div></div><div class=\"gap-container px-container-x py-container-y flex flex-col hidden\" id=\"tab-ds336m-2\" data-tab-group=\"tabs-ds336m\"><div>Pricing content goes here. This panel is hidden until Tab 3 is clicked.</div></div></div>"
 },
 {
  "component": "Container",
  "category": "Interactive",
  "label": "Accordion",
  "description": "Click a row to reveal what's hidden inside.",
  "snippet": "<div class=\"flex flex-col w-full accordion-slide-fade\"><details class=\"border-base-300 group border-b\" name=\"accordion-g1l1zu\"><summary class=\"flex cursor-pointer list-none flex-row items-center justify-between px-4 py-3 select-none\"><p class=\"font-medium\">How does the accordion work?</p><span class=\"fill-current inline-flex items-center justify-center h-5 w-5 transition-transform duration-200 group-open:rotate-180 [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbChevronDown\" | icon }}</span></summary><div class=\"text-base-content/80 px-4 pb-4\"><div>Native <details> elements share a name attribute, giving single-open exclusive toggle with zero JavaScript.</div></div></details><details class=\"border-base-300 group border-b\" name=\"accordion-g1l1zu\"><summary class=\"flex cursor-pointer list-none flex-row items-center justify-between px-4 py-3 select-none\"><p class=\"font-medium\">Can I have multiple panels open?</p><span class=\"fill-current inline-flex items-center justify-center h-5 w-5 transition-transform duration-200 group-open:rotate-180 [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbChevronDown\" | icon }}</span></summary><div class=\"text-base-content/80 px-4 pb-4\"><div>Remove the name attr from each item to allow multiple panels open at once.</div></div></details><details class=\"border-base-300 group border-b\" name=\"accordion-g1l1zu\"><summary class=\"flex cursor-pointer list-none flex-row items-center justify-between px-4 py-3 select-none\"><p class=\"font-medium\">How do I customize the chevron?</p><span class=\"fill-current inline-flex items-center justify-center h-5 w-5 transition-transform duration-200 group-open:rotate-180 [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbChevronDown\" | icon }}</span></summary><div class=\"text-base-content/80 px-4 pb-4\"><div>Use the Modifiers Modal to author your own animation classes — or swap the Chevron icon to any other ref-icon ref.</div></div></details></div>"
 },
 {
  "component": "Container",
  "category": "Interactive",
  "label": "Cookie Consent",
  "description": "The 'accept cookies' bar at the bottom of the page.",
  "snippet": "<div class=\"contents\"><div class=\"bg-base-200 text-base-content fixed right-0 bottom-0 left-0 z-[1100] hidden shadow-[0_-2px_10px_rgba(0,0,0,0.1)]\" id=\"cookie-consent-onxtvg\" data-show-on=\"load\" data-show-target=\"cookie-consent-onxtvg\" data-show-dir=\"show\" data-show-if=\"!ls:ph-cookie-consent-onxtvg\" popover=\"manual\"><div class=\"gap-space-sm px-space-md py-space-sm max-w-page mx-auto flex flex-col items-center justify-between sm:flex-row\"><p class=\"text-base-content/80 text-sm\">We use cookies to enhance your experience. By continuing to visit this site you agree to our use of cookies.</p><div class=\"gap-space-xs flex shrink-0 flex-row items-center\"><button class=\"btn btn-ghost btn-sm rounded-box font-medium\" commandfor=\"cookie-consent-onxtvg\" command=\"hide-popover\" data-state-set=\"ls:ph-cookie-consent-onxtvg:rejected\" type=\"button\" data-ph-actions=\"[{&quot;type&quot;:&quot;show-hide&quot;,&quot;target&quot;:&quot;cookie-consent-onxtvg&quot;,&quot;direction&quot;:&quot;hide&quot;,&quot;trigger&quot;:&quot;click&quot;,&quot;method&quot;:&quot;class&quot;},{&quot;type&quot;:&quot;set-local-storage&quot;,&quot;key&quot;:&quot;ph-cookie-consent-onxtvg&quot;,&quot;value&quot;:&quot;rejected&quot;}]\">Reject</button><button class=\"btn btn-primary btn-sm rounded-box font-medium\" commandfor=\"cookie-consent-onxtvg\" command=\"hide-popover\" data-state-set=\"ls:ph-cookie-consent-onxtvg:accepted\" type=\"button\" data-ph-actions=\"[{&quot;type&quot;:&quot;show-hide&quot;,&quot;target&quot;:&quot;cookie-consent-onxtvg&quot;,&quot;direction&quot;:&quot;hide&quot;,&quot;trigger&quot;:&quot;click&quot;,&quot;method&quot;:&quot;class&quot;},{&quot;type&quot;:&quot;set-local-storage&quot;,&quot;key&quot;:&quot;ph-cookie-consent-onxtvg&quot;,&quot;value&quot;:&quot;accepted&quot;}]\">Accept</button></div></div></div></div>"
 },
 {
  "component": "Container",
  "category": "Interactive",
  "label": "Dropdown",
  "description": "A menu that drops down when you click the trigger.",
  "snippet": "<div class=\"group relative inline-flex flex-col self-start\" tabindex=\"0\"><button class=\"btn btn-primary rounded-box px-space-md py-space-xs min-h-12 font-semibold flex flex-row items-center justify-center gap-2\" type=\"button\">Menu<span class=\"w-5 h-5 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbChevronDown\" | icon }}</span></button><div class=\"bg-base-200 text-base-content rounded-box border-base-300 py-space-xs absolute top-full left-0 z-50 mt-1 hidden min-w-48 flex-col overflow-hidden border shadow-lg group-focus-within:flex\" onclick=\"if (event.currentTarget.closest('[tabindex]')) event.currentTarget.closest('[tabindex]').blur()\"><button class=\"hover:bg-neutral px-space-sm py-space-xs w-full rounded-none border-0 text-left text-sm cursor-pointer\" type=\"button\">Option 1</button><button class=\"hover:bg-neutral px-space-sm py-space-xs w-full rounded-none border-0 text-left text-sm cursor-pointer\" type=\"button\">Option 2</button><button class=\"hover:bg-neutral px-space-sm py-space-xs w-full rounded-none border-0 text-left text-sm cursor-pointer\" type=\"button\">Option 3</button></div></div>"
 },
 {
  "component": "Container",
  "category": "Lists",
  "label": "Bulleted List",
  "description": "A simple bulleted list of points.",
  "snippet": "<ul class=\"list-disc pl-space-md space-y-space-xs\"><li><div>First point</div></li><li><div>Second point</div></li><li><div>Third point</div></li></ul>"
 },
 {
  "component": "Container",
  "category": "Lists",
  "label": "Numbered List",
  "description": "An ordered list with numbers down the left.",
  "snippet": "<ol class=\"list-decimal pl-space-md space-y-space-xs\"><li><div>First point</div></li><li><div>Second point</div></li><li><div>Third point</div></li></ol>"
 },
 {
  "component": "Container",
  "category": "Lists",
  "label": "Checklist",
  "description": "A list of rows each with a leading check icon.",
  "snippet": "<ul class=\"list-none flex flex-col gap-space-sm\"><li class=\"flex flex-row items-start gap-space-xs\"><span class=\"fill-current inline-flex items-center justify-center text-primary h-5 w-5 shrink-0 [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbCheck\" | icon }}</span><div class=\"min-w-0 flex-1\">First item</div></li><li class=\"flex flex-row items-start gap-space-xs\"><span class=\"fill-current inline-flex items-center justify-center text-primary h-5 w-5 shrink-0 [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbCheck\" | icon }}</span><div class=\"min-w-0 flex-1\">Second item</div></li><li class=\"flex flex-row items-start gap-space-xs\"><span class=\"fill-current inline-flex items-center justify-center text-primary h-5 w-5 shrink-0 [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbCheck\" | icon }}</span><div class=\"min-w-0 flex-1\">Third item</div></li></ul>"
 },
 {
  "component": "Container",
  "category": "Lists",
  "label": "List Item",
  "description": "A single <li> row inside a list.",
  "snippet": "<li><div>List item</div></li>"
 },
 {
  "component": "Container",
  "category": "Tables",
  "label": "Table",
  "description": "A data table with header row and body rows.",
  "snippet": "<table class=\"table w-full border-collapse text-sm\"><thead><tr><th class=\"border-base-300 border-b px-space-sm py-space-xs text-left font-semibold\" scope=\"col\"><div>Column A</div></th><th class=\"border-base-300 border-b px-space-sm py-space-xs text-left font-semibold\" scope=\"col\"><div>Column B</div></th><th class=\"border-base-300 border-b px-space-sm py-space-xs text-left font-semibold\" scope=\"col\"><div>Column C</div></th></tr></thead><tbody><tr><td class=\"border-base-300 border-b px-space-sm py-space-xs\"><div>Row 1, A</div></td><td class=\"border-base-300 border-b px-space-sm py-space-xs\"><div>Row 1, B</div></td><td class=\"border-base-300 border-b px-space-sm py-space-xs\"><div>Row 1, C</div></td></tr><tr><td class=\"border-base-300 border-b px-space-sm py-space-xs\"><div>Row 2, A</div></td><td class=\"border-base-300 border-b px-space-sm py-space-xs\"><div>Row 2, B</div></td><td class=\"border-base-300 border-b px-space-sm py-space-xs\"><div>Row 2, C</div></td></tr></tbody></table>"
 },
 {
  "component": "Container",
  "category": "Tables",
  "label": "Table Head",
  "description": "A <thead> section — header rows for a table.",
  "snippet": "<thead><tr><th class=\"border-base-300 border-b px-space-sm py-space-xs text-left font-semibold\" scope=\"col\"><div>Column</div></th></tr></thead>"
 },
 {
  "component": "Container",
  "category": "Tables",
  "label": "Table Body",
  "description": "A <tbody> section — data rows for a table.",
  "snippet": "<tbody><tr><td class=\"border-base-300 border-b px-space-sm py-space-xs\"><div>Cell</div></td></tr></tbody>"
 },
 {
  "component": "Container",
  "category": "Tables",
  "label": "Table Foot",
  "description": "A <tfoot> section — footer rows for a table.",
  "snippet": "<tfoot><tr><td class=\"border-base-300 border-b px-space-sm py-space-xs\"><div>Total</div></td></tr></tfoot>"
 },
 {
  "component": "Container",
  "category": "Tables",
  "label": "Table Row",
  "description": "A single <tr> with one cell.",
  "snippet": "<tr><td class=\"border-base-300 border-b px-space-sm py-space-xs\"><div>Cell</div></td></tr>"
 },
 {
  "component": "Container",
  "category": "Tables",
  "label": "Table Cell",
  "description": "A single <td> data cell.",
  "snippet": "<td class=\"border-base-300 border-b px-space-sm py-space-xs\"><div>Cell</div></td>"
 },
 {
  "component": "Container",
  "category": "Tables",
  "label": "Table Header Cell",
  "description": "A single <th> header cell with scope=col.",
  "snippet": "<th class=\"border-base-300 border-b px-space-sm py-space-xs text-left font-semibold\" scope=\"col\"><div>Header</div></th>"
 },
 {
  "component": "Container",
  "category": "Dividers",
  "label": "Spacer",
  "description": "An empty gap that pushes things apart.",
  "snippet": "<div class=\"h-16 w-full bg-transparent\" aria-hidden=\"true\"></div>"
 },
 {
  "component": "Container",
  "category": "Dividers",
  "label": "Divider",
  "description": "A thin line between sections.",
  "snippet": "<div class=\"border-t w-full\" role=\"separator\"></div>"
 },
 {
  "component": "Container",
  "category": "Navigation",
  "label": "Navbar",
  "description": "A site header with logo, links, and a mobile menu.",
  "snippet": "<div class=\"contents\"><nav class=\"px-container-x py-space-sm bg-base-100 flex w-full items-center justify-between\"><div class=\"gap-space-sm flex flex-row items-center\"><div class=\"bg-primary flex h-10 w-10 items-center justify-center rounded-md\"><span class=\"fill-current inline-flex items-center justify-center text-primary-content h-6 w-6 [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbBolt\" | icon }}</span></div><span class=\"text-lg font-bold font-heading\">Brand</span></div><div class=\"gap-space-md hidden items-center lg:flex\"><a class=\"text-base-content hover:text-primary\" href=\"#\">Home</a><a class=\"text-base-content hover:text-primary\" href=\"#features\">Features</a><a class=\"text-base-content hover:text-primary\" href=\"#pricing\">Pricing</a><a class=\"btn btn-primary rounded-box px-space-md py-space-xs min-h-12 font-semibold\" href=\"#\">Get started</a></div><button class=\"text-base-content px-space-xs py-space-xs flex items-center justify-center bg-transparent lg:hidden flex flex-row items-center justify-center gap-2 cursor-pointer\" commandfor=\"nav-3a9omv\" command=\"show-popover\" aria-label=\"Open menu\" type=\"button\"><span class=\"w-7 h-7 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbMenu2\" | icon }}</span></button></nav><div class=\"bg-base-100 p-space-lg fixed inset-0 z-[1200] hidden h-full flex-col lg:hidden\" id=\"nav-3a9omv\" onclick=\"var a = event.target.closest('a, button[data-action]'); if (a) event.currentTarget.hidePopover();\" popover=\"manual\"><div class=\"pb-space-md flex items-center justify-end\"><button class=\"text-base-content px-space-xs py-space-xs flex items-center justify-center bg-transparent flex flex-row items-center justify-center gap-2 cursor-pointer\" commandfor=\"nav-3a9omv\" command=\"hide-popover\" aria-label=\"Close\" type=\"button\"><span class=\"w-6 h-6 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbX\" | icon }}</span></button></div><div class=\"gap-space-sm flex flex-col\"><a class=\"text-base-content py-space-sm w-full justify-start text-lg\" href=\"#\">Home</a><a class=\"text-base-content py-space-sm w-full justify-start text-lg\" href=\"#features\">Features</a><a class=\"text-base-content py-space-sm w-full justify-start text-lg\" href=\"#pricing\">Pricing</a><a class=\"btn btn-primary rounded-box px-space-md py-space-xs mt-space-md min-h-12 font-semibold\" href=\"#\">Get started</a></div></div></div>"
 },
 {
  "component": "Container",
  "category": "Navigation",
  "label": "Navbar (mega)",
  "description": "A header with a big drop-down panel of grouped links.",
  "snippet": "<div class=\"contents\"><nav class=\"px-container-x py-space-sm bg-base-100 relative flex w-full items-center justify-between\"><div class=\"gap-space-sm flex flex-row items-center\"><div class=\"bg-primary flex h-10 w-10 items-center justify-center rounded-md\"><span class=\"fill-current inline-flex items-center justify-center text-primary-content h-6 w-6 [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbBolt\" | icon }}</span></div><span class=\"text-lg font-bold font-heading\">Brand</span></div><div class=\"gap-space-md hidden items-center lg:flex\"><button class=\"text-base-content hover:text-primary flex flex-row items-center justify-center gap-2 cursor-pointer\" commandfor=\"mega-ucimzb\" command=\"toggle-popover\" type=\"button\">Products<span class=\"w-4 h-4 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbChevronDown\" | icon }}</span></button><a class=\"text-base-content hover:text-primary\" href=\"#pricing\">Pricing</a><a class=\"btn btn-primary rounded-box px-space-md py-space-xs min-h-12 font-semibold\" href=\"#\">Get started</a></div><button class=\"text-base-content px-space-xs py-space-xs flex items-center justify-center bg-transparent lg:hidden flex flex-row items-center justify-center gap-2 cursor-pointer\" commandfor=\"nav-tyvhpg\" command=\"show-popover\" aria-label=\"Open menu\" type=\"button\"><span class=\"w-7 h-7 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbMenu2\" | icon }}</span></button><div class=\"bg-base-100 border-base-200 px-container-x py-space-lg absolute top-full right-0 left-0 z-[1100] hidden border-t shadow-xl\" id=\"mega-ucimzb\" popover=\"manual\"><div class=\"gap-space-lg max-w-page mx-auto grid w-full grid-cols-3\"><div class=\"gap-space-xs flex flex-col\"><h4 class=\"text-sm font-semibold uppercase tracking-wide text-base-content/60\">Platform</h4><a class=\"text-base-content hover:text-primary justify-start\" href=\"#\">Editor</a><a class=\"text-base-content hover:text-primary justify-start\" href=\"#\">Templates</a></div><div class=\"gap-space-xs flex flex-col\"><h4 class=\"text-sm font-semibold uppercase tracking-wide text-base-content/60\">Solutions</h4><a class=\"text-base-content hover:text-primary justify-start\" href=\"#\">Marketing</a><a class=\"text-base-content hover:text-primary justify-start\" href=\"#\">Storefront</a></div><div class=\"gap-space-xs flex flex-col\"><h4 class=\"text-sm font-semibold uppercase tracking-wide text-base-content/60\">Resources</h4><a class=\"text-base-content hover:text-primary justify-start\" href=\"#\">Docs</a><a class=\"text-base-content hover:text-primary justify-start\" href=\"#\">Blog</a></div></div></div></nav><div class=\"bg-base-100 p-space-lg fixed inset-0 z-[1200] hidden h-full flex-col lg:hidden\" id=\"nav-tyvhpg\" onclick=\"var a = event.target.closest('a, button[data-action]'); if (a) event.currentTarget.hidePopover();\" popover=\"manual\"><div class=\"pb-space-md flex items-center justify-end\"><button class=\"text-base-content px-space-xs py-space-xs flex items-center justify-center bg-transparent flex flex-row items-center justify-center gap-2 cursor-pointer\" commandfor=\"nav-tyvhpg\" command=\"hide-popover\" aria-label=\"Close\" type=\"button\"><span class=\"w-6 h-6 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbX\" | icon }}</span></button></div><div class=\"gap-space-sm flex flex-col\"><a class=\"text-base-content py-space-sm w-full justify-start text-lg\" href=\"#\">Products</a><a class=\"text-base-content py-space-sm w-full justify-start text-lg\" href=\"#pricing\">Pricing</a><a class=\"btn btn-primary rounded-box px-space-md py-space-xs mt-space-md min-h-12 font-semibold\" href=\"#\">Get started</a></div></div></div>"
 },
 {
  "component": "Container",
  "category": "Navigation",
  "label": "Mobile Menu",
  "description": "Just the hamburger button and slide-in drawer.",
  "snippet": "<div class=\"contents\"><button class=\"text-base-content px-space-xs py-space-xs flex items-center justify-center bg-transparent lg:hidden flex flex-row items-center justify-center gap-2 cursor-pointer\" commandfor=\"mnav-22fi08\" command=\"show-popover\" aria-label=\"Open menu\" type=\"button\"><span class=\"w-7 h-7 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbMenu2\" | icon }}</span></button><div class=\"bg-base-100 p-space-lg fixed inset-0 z-[1200] hidden h-full flex-col lg:hidden\" id=\"mnav-22fi08\" onclick=\"var a = event.target.closest('a, button[data-action]'); if (a) event.currentTarget.hidePopover();\" popover=\"manual\"><div class=\"pb-space-md flex items-center justify-end\"><button class=\"text-base-content px-space-xs py-space-xs flex items-center justify-center bg-transparent flex flex-row items-center justify-center gap-2 cursor-pointer\" commandfor=\"mnav-22fi08\" command=\"hide-popover\" aria-label=\"Close\" type=\"button\"><span class=\"w-6 h-6 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbX\" | icon }}</span></button></div><div class=\"gap-space-sm flex flex-col\"><a class=\"text-base-content py-space-sm w-full justify-start text-lg\" href=\"#\">Home</a><a class=\"text-base-content py-space-sm w-full justify-start text-lg\" href=\"#\">About</a><a class=\"text-base-content py-space-sm w-full justify-start text-lg\" href=\"#\">Contact</a></div></div></div>"
 },
 {
  "component": "Container",
  "category": "Buttons",
  "label": "Button Group",
  "description": "A row of buttons sitting next to each other.",
  "snippet": "<div class=\"flex flex-col items-center justify-start gap-space-xs md:flex-row md:items-center md:justify-start w-auto\"><button class=\"btn btn-primary rounded-box px-space-md py-space-xs min-h-12 font-semibold\" type=\"button\">Button 1</button><button class=\"btn btn-primary rounded-box px-space-md py-space-xs min-h-12 font-semibold\" type=\"button\">Button 2</button><button class=\"btn btn-primary rounded-box px-space-md py-space-xs min-h-12 font-semibold\" type=\"button\">Button 3</button></div>"
 },
 {
  "component": "Container",
  "category": "Navigation",
  "label": "Social Nav",
  "description": "A row of social icons with brand-colour fills.",
  "snippet": "<div class=\"flex flex-row items-center gap-container md:flex md:flex-row md:items-center md:gap-container\"><button class=\"px-(--button-padding-x) py-(--button-padding-y) bg-primary text-primary-content rounded-box flex flex-row items-center justify-center gap-2 cursor-pointer\" aria-label=\"Twitter\" type=\"button\"><span class=\"w-6 h-6 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"fa6/FaXTwitter\" | icon }}</span></button><button class=\"px-(--button-padding-x) py-(--button-padding-y) bg-primary text-primary-content rounded-box flex flex-row items-center justify-center gap-2 cursor-pointer\" aria-label=\"Facebook\" type=\"button\"><span class=\"w-6 h-6 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"fa6/FaFacebook\" | icon }}</span></button><button class=\"px-(--button-padding-x) py-(--button-padding-y) bg-primary text-primary-content rounded-box flex flex-row items-center justify-center gap-2 cursor-pointer\" aria-label=\"Instagram\" type=\"button\"><span class=\"w-6 h-6 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"fa6/FaInstagram\" | icon }}</span></button><button class=\"px-(--button-padding-x) py-(--button-padding-y) bg-primary text-primary-content rounded-box flex flex-row items-center justify-center gap-2 cursor-pointer\" aria-label=\"Linkedin\" type=\"button\"><span class=\"w-6 h-6 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"fa6/FaLinkedin\" | icon }}</span></button></div>"
 },
 {
  "component": "Container",
  "category": "Navigation",
  "label": "Social Icons",
  "description": "A row of social icons coloured by brand.",
  "snippet": "<div class=\"flex flex-row items-center gap-container md:flex md:flex-row md:items-center md:gap-container\"><button class=\"btn btn-ghost text-[#1DA1F2] flex flex-row items-center justify-center gap-2\" aria-label=\"Twitter\" type=\"button\"><span class=\"w-6 h-6 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"fa6/FaXTwitter\" | icon }}</span></button><button class=\"btn btn-ghost text-[#1877F2] flex flex-row items-center justify-center gap-2\" aria-label=\"Facebook\" type=\"button\"><span class=\"w-6 h-6 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"fa6/FaFacebook\" | icon }}</span></button><button class=\"btn btn-ghost text-[#E4405F] flex flex-row items-center justify-center gap-2\" aria-label=\"Instagram\" type=\"button\"><span class=\"w-6 h-6 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"fa6/FaInstagram\" | icon }}</span></button><button class=\"btn btn-ghost text-[#0A66C2] flex flex-row items-center justify-center gap-2\" aria-label=\"Linkedin\" type=\"button\"><span class=\"w-6 h-6 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"fa6/FaLinkedin\" | icon }}</span></button><button class=\"btn btn-ghost text-[#FF0000] flex flex-row items-center justify-center gap-2\" aria-label=\"Youtube\" type=\"button\"><span class=\"w-6 h-6 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"fa6/FaYoutube\" | icon }}</span></button></div>"
 },
 {
  "component": "Container",
  "category": "Navigation",
  "label": "Plain Nav",
  "description": "A simple row of text links.",
  "snippet": "<div class=\"flex flex-row items-center gap-container md:flex md:flex-row md:items-center md:gap-container\"><button class=\"px-(--button-padding-x) py-(--button-padding-y) flex-col gap-1.5 items-center justify-center cursor-pointer\" type=\"button\">Home</button><button class=\"px-(--button-padding-x) py-(--button-padding-y) flex-col gap-1.5 items-center justify-center cursor-pointer\" type=\"button\">About</button><button class=\"px-(--button-padding-x) py-(--button-padding-y) flex-col gap-1.5 items-center justify-center cursor-pointer\" type=\"button\">Services</button><button class=\"px-(--button-padding-x) py-(--button-padding-y) flex-col gap-1.5 items-center justify-center cursor-pointer\" type=\"button\">Contact</button></div>"
 },
 {
  "component": "Container",
  "category": "Navigation",
  "label": "Minimal Nav",
  "description": "Nav links with a coloured pill behind each.",
  "snippet": "<div class=\"flex flex-row items-center gap-container md:flex md:flex-row md:items-center md:gap-container\"><button class=\"px-(--button-padding-x) py-(--button-padding-y) flex-col gap-1.5 items-center justify-center bg-primary text-primary-content rounded-box cursor-pointer\" type=\"button\">Home</button><button class=\"px-(--button-padding-x) py-(--button-padding-y) flex-col gap-1.5 items-center justify-center bg-primary text-primary-content rounded-box cursor-pointer\" type=\"button\">About</button><button class=\"px-(--button-padding-x) py-(--button-padding-y) flex-col gap-1.5 items-center justify-center bg-primary text-primary-content rounded-box cursor-pointer\" type=\"button\">Services</button><button class=\"px-(--button-padding-x) py-(--button-padding-y) flex-col gap-1.5 items-center justify-center bg-primary text-primary-content rounded-box cursor-pointer\" type=\"button\">Contact</button></div>"
 },
 {
  "component": "Container",
  "category": "Navigation",
  "label": "Pill Nav",
  "description": "A compact pill-shaped row of nav links.",
  "snippet": "<div class=\"flex flex-row items-center gap-space-xs md:flex md:flex-row md:items-center md:gap-space-xs bg-primary rounded-full px-space-xs py-space-xs\"><button class=\"px-(--button-padding-x) py-(--button-padding-y) flex-col gap-1.5 items-center justify-center text-primary-content border-0 bg-transparent cursor-pointer\" type=\"button\">Home</button><button class=\"px-(--button-padding-x) py-(--button-padding-y) flex-col gap-1.5 items-center justify-center text-primary-content border-0 bg-transparent cursor-pointer\" type=\"button\">About</button><button class=\"px-(--button-padding-x) py-(--button-padding-y) flex-col gap-1.5 items-center justify-center text-primary-content border-0 bg-transparent cursor-pointer\" type=\"button\">Contact</button></div>"
 },
 {
  "component": "Container",
  "category": "Images",
  "label": "Image Group",
  "description": "A row of pictures sitting next to each other.",
  "snippet": "<div class=\"flex flex-row items-center gap-space-sm w-full\"></div>"
 },
 {
  "component": "Container",
  "category": "Images",
  "label": "Image Grid",
  "description": "A grid of pictures with equal-width columns.",
  "snippet": "<div class=\"grid grid-cols-3 gap-space-sm w-full\"></div>"
 },
 {
  "component": "Container",
  "category": "Images",
  "label": "Image Masonry",
  "description": "A staggered Pinterest-style column layout.",
  "snippet": "<div class=\"columns-3 gap-space-sm w-full [&>*]:mb-space-sm [&>*]:break-inside-avoid\"></div>"
 },
 {
  "component": "Container",
  "category": "Images",
  "label": "Image Marquee",
  "description": "Pictures scrolling sideways in an endless loop.",
  "snippet": "<div class=\"w-full overflow-hidden\"><div class=\"flex w-max hover:[animation-play-state:paused]\"><div class=\"flex min-w-[100vw] shrink-0 items-center justify-around\"></div><div class=\"flex min-w-[100vw] shrink-0 items-center justify-around\" aria-hidden=\"true\"></div></div></div>"
 },
 {
  "component": "Container",
  "category": "Images",
  "label": "Image Carousel",
  "description": "A slideshow with prev/next arrows and dots.",
  "snippet": "<div class=\"relative overflow-hidden w-full rounded-box\"><div class=\"flex transition-transform duration-500 ease-in-out\" style=\"--carousel-items: 3; transform: translateX(calc(var(--carousel-index, 0) * -100% / var(--carousel-items, 1))); --carousel-index: 0\" data-carousel-track=\"carousel-f72h7h\"></div><button class=\"bg-base-100/80 text-base-content hover:bg-base-100 absolute top-1/2 left-2 z-10 -translate-y-1/2 rounded-full p-2 shadow-md transition-colors flex flex-row items-center justify-center gap-2 cursor-pointer\" data-state-step=\"carousel-f72h7h:-1\" data-min=\"0\" data-max=\"2\" aria-label=\"Button\" type=\"button\"><span class=\"w-6 h-6 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbChevronLeft\" | icon }}</span></button><button class=\"bg-base-100/80 text-base-content hover:bg-base-100 absolute top-1/2 right-2 z-10 -translate-y-1/2 rounded-full p-2 shadow-md transition-colors flex flex-row items-center justify-center gap-2 cursor-pointer\" data-state-step=\"carousel-f72h7h:+1\" data-min=\"0\" data-max=\"2\" aria-label=\"Button\" type=\"button\"><span class=\"w-6 h-6 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbChevronRight\" | icon }}</span></button><div class=\"absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 gap-2\"><button class=\"bg-base-content/30 hover:bg-base-content/60 size-2.5 rounded-full transition-all cursor-pointer\" data-state-set=\"carousel-f72h7h:0\" data-state-class=\"carousel-f72h7h=0=>bg-primary scale-125\" type=\"button\"></button><button class=\"bg-base-content/30 hover:bg-base-content/60 size-2.5 rounded-full transition-all cursor-pointer\" data-state-set=\"carousel-f72h7h:1\" data-state-class=\"carousel-f72h7h=1=>bg-primary scale-125\" type=\"button\"></button><button class=\"bg-base-content/30 hover:bg-base-content/60 size-2.5 rounded-full transition-all cursor-pointer\" data-state-set=\"carousel-f72h7h:2\" data-state-class=\"carousel-f72h7h=2=>bg-primary scale-125\" type=\"button\"></button></div></div>"
 },
 {
  "component": "Container",
  "category": "Images",
  "label": "Image Hero",
  "description": "A full-width slideshow showing one big image at a time.",
  "snippet": "<div class=\"relative overflow-hidden w-full rounded-box\"><div class=\"flex transition-transform duration-500 ease-in-out\" style=\"--carousel-items: 1; transform: translateX(calc(var(--carousel-index, 0) * -100% / var(--carousel-items, 1))); --carousel-index: 0\" data-carousel-track=\"carousel-qm909y\"></div><button class=\"bg-base-100/80 text-base-content hover:bg-base-100 absolute top-1/2 left-2 z-10 -translate-y-1/2 rounded-full p-2 shadow-md transition-colors flex flex-row items-center justify-center gap-2 cursor-pointer\" data-state-step=\"carousel-qm909y:-1\" data-min=\"0\" data-max=\"2\" aria-label=\"Button\" type=\"button\"><span class=\"w-6 h-6 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbChevronLeft\" | icon }}</span></button><button class=\"bg-base-100/80 text-base-content hover:bg-base-100 absolute top-1/2 right-2 z-10 -translate-y-1/2 rounded-full p-2 shadow-md transition-colors flex flex-row items-center justify-center gap-2 cursor-pointer\" data-state-step=\"carousel-qm909y:+1\" data-min=\"0\" data-max=\"2\" aria-label=\"Button\" type=\"button\"><span class=\"w-6 h-6 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbChevronRight\" | icon }}</span></button><div class=\"absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 gap-2\"><button class=\"bg-base-content/30 hover:bg-base-content/60 size-2.5 rounded-full transition-all cursor-pointer\" data-state-set=\"carousel-qm909y:0\" data-state-class=\"carousel-qm909y=0=>bg-primary scale-125\" type=\"button\"></button><button class=\"bg-base-content/30 hover:bg-base-content/60 size-2.5 rounded-full transition-all cursor-pointer\" data-state-set=\"carousel-qm909y:1\" data-state-class=\"carousel-qm909y=1=>bg-primary scale-125\" type=\"button\"></button><button class=\"bg-base-content/30 hover:bg-base-content/60 size-2.5 rounded-full transition-all cursor-pointer\" data-state-set=\"carousel-qm909y:2\" data-state-class=\"carousel-qm909y=2=>bg-primary scale-125\" type=\"button\"></button></div></div>"
 },
 {
  "component": "Container",
  "category": "Grid",
  "label": "Single column",
  "description": "Just one column — everything stacks.",
  "snippet": "<div class=\"grid w-full min-w-0 text-base-content grid-cols-1 gap-space-md\"><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div></div>"
 },
 {
  "component": "Container",
  "category": "Grid",
  "label": "Two columns",
  "description": "Two equal columns on desktop.",
  "snippet": "<div class=\"grid w-full min-w-0 text-base-content grid-cols-1 gap-space-md md:grid-cols-2\"><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div></div>"
 },
 {
  "component": "Container",
  "category": "Grid",
  "label": "Three columns",
  "description": "Three columns on bigger screens.",
  "snippet": "<div class=\"grid w-full min-w-0 text-base-content grid-cols-1 gap-space-md sm:grid-cols-2 lg:grid-cols-3\"><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div></div>"
 },
 {
  "component": "Container",
  "category": "Grid",
  "label": "Four columns",
  "description": "Four columns — good for cards or icons.",
  "snippet": "<div class=\"grid w-full min-w-0 text-base-content grid-cols-2 gap-space-md md:grid-cols-4\"><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div></div>"
 },
 {
  "component": "Container",
  "category": "Grid",
  "label": "2x2 grid",
  "description": "Two columns by two rows.",
  "snippet": "<div class=\"grid w-full min-w-0 text-base-content grid-cols-2 grid-rows-2 gap-space-md\"><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div></div>"
 },
 {
  "component": "Container",
  "category": "Grid",
  "label": "3x2 grid",
  "description": "Three columns by two rows.",
  "snippet": "<div class=\"grid w-full min-w-0 text-base-content grid-cols-3 grid-rows-2 gap-space-md\"><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div></div>"
 },
 {
  "component": "Container",
  "category": "Grid",
  "label": "Wide left",
  "description": "Big main column on the left, sidebar on the right.",
  "snippet": "<div class=\"grid w-full min-w-0 text-base-content grid-cols-1 gap-space-md md:grid-cols-[2fr_1fr]\"><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div></div>"
 },
 {
  "component": "Container",
  "category": "Grid",
  "label": "Wide right",
  "description": "Sidebar on the left, big main column on the right.",
  "snippet": "<div class=\"grid w-full min-w-0 text-base-content grid-cols-1 gap-space-md md:grid-cols-[1fr_2fr]\"><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div></div>"
 },
 {
  "component": "Container",
  "category": "Grid",
  "label": "Wide middle",
  "description": "Three columns with the middle one bigger.",
  "snippet": "<div class=\"grid w-full min-w-0 text-base-content grid-cols-1 gap-space-md lg:grid-cols-[1fr_2fr_1fr]\"><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div><div class=\"flex flex-col gap-space-sm p-space-sm min-h-24 w-full bg-base-200 rounded-box\"></div></div>"
 },
 {
  "component": "Data",
  "category": "Layout",
  "label": "Data",
  "description": "A list that repeats per item — products, orders, etc.",
  "snippet": "<div></div>"
 },
 {
  "component": "Text",
  "category": "Text",
  "label": "Title",
  "description": "A big heading at the top of a section.",
  "snippet": "<div class=\"text-4xl\">tempor proident mollit sint</div>"
 },
 {
  "component": "Text",
  "category": "Text",
  "label": "Sub-title",
  "description": "A smaller heading under the main one.",
  "snippet": "<div class=\"text-xl\">Volutpat adipiscing sed mollit nulla aliquip eiusmod.</div>"
 },
 {
  "component": "Text",
  "category": "Text",
  "label": "Paragraph",
  "description": "A block of body copy.",
  "snippet": "<p>Feugiat sunt praesent aliquip vel officia semper irure nostrud nostrud aute. Aliquip aliqua deserunt volutpat nibh nibh occaecat accumsan cillum minim maecenas quis in. Vel volutpat ut magna dolore incididunt sunt in velit dolor lacus tempor deserunt. Ullamco praesent aliquip volutpat consectetur cupidatat cillum sunt enim. Officia lacus ut quis in volutpat excepteur semper semper qui maecenas.</p>"
 },
 {
  "component": "Text",
  "category": "Text",
  "label": "Rich content",
  "description": "Saved HTML from a CMS / collection richText field — headings, lists, and links keep their block styling.",
  "snippet": "<div class=\"[&_h2]:font-heading [&_h2]:font-semibold [&_h2]:text-2xl [&_h2]:mt-space-md [&_h2]:mb-space-xs [&_h3]:font-heading [&_h3]:font-semibold [&_h3]:text-xl [&_h3]:mt-space-md [&_h3]:mb-space-xs [&_h4]:font-heading [&_h4]:font-semibold [&_h4]:text-lg [&_h4]:mt-space-sm [&_h4]:mb-space-xs [&_p]:mb-space-sm [&_ul]:mb-space-sm [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:mb-space-sm [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:mb-space-2xs [&_a]:text-primary [&_a]:underline [&_strong]:font-semibold [&_em]:italic [&_blockquote]:my-space-sm [&_blockquote]:border-l-2 [&_blockquote]:border-base-content/20 [&_blockquote]:pl-space-sm [&_blockquote]:italic [&_code]:rounded [&_code]:bg-base-200 [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-sm [&_hr]:my-space-md [&_hr]:border-base-content/15 [&_img]:my-space-sm [&_img]:rounded-box [&>*:last-child]:mb-0\"><h2>Section heading</h2><p>Bind this node to a rich text field.</p><ul><li>First point</li><li>Second point</li></ul></div>"
 },
 {
  "component": "Image",
  "category": "Images",
  "label": "Image",
  "description": "A picture that scales to fit its slot.",
  "snippet": ""
 },
 {
  "component": "Icon",
  "category": "Icons",
  "label": "Icon",
  "description": "A small standalone icon.",
  "snippet": "<span class=\"fill-current inline-flex items-center justify-center size-6 [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbStar\" | icon }}</span>"
 },
 {
  "component": "Icon",
  "category": "Icons",
  "label": "Large Icon",
  "description": "A bigger icon for feature tiles or hero badges.",
  "snippet": "<span class=\"fill-current inline-flex items-center justify-center size-12 text-primary [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbBolt\" | icon }}</span>"
 },
 {
  "component": "Button",
  "category": "Buttons",
  "label": "Button",
  "description": "A clickable button — your main call-to-action.",
  "snippet": "<button class=\"btn btn-primary rounded-box px-space-md py-space-xs min-h-12 font-semibold self-start\" type=\"button\">Button</button>"
 },
 {
  "component": "Link",
  "category": "Buttons",
  "label": "Link",
  "description": "Plain text you can click to go somewhere.",
  "snippet": "<a class=\"link link-hover\">Learn more</a>"
 },
 {
  "component": "Link",
  "category": "Buttons",
  "label": "Arrow Link",
  "description": "A 'read more' style text link with an arrow on the end.",
  "snippet": "<a class=\"link link-hover inline-flex flex-row items-center gap-1.5\">Read more<span class=\"w-4 h-4 fill-current flex items-center justify-center [&>svg]:w-full [&>svg]:h-full\" aria-hidden=\"true\">{{ \"tb/TbArrowRight\" | icon }}</span></a>"
 },
 {
  "component": "Form",
  "category": "Forms",
  "label": "Subscribe Form",
  "description": "An email-only form — newsletter sign-ups, etc.",
  "snippet": "{% form 'contact' %}<div class=\"flex flex-col w-full gap-container\"><input id=\"ph-input-blk_2\" class=\"p-(--input-padding) w-full border-solid border-(length:--border) border-(--input-border-color) rounded-field bg-(--input-bg-color) text-(--input-text-color) placeholder:text-(--input-placeholder-color)\" type=\"email\" name=\"email\" placeholder=\"your@email.com\" autocomplete=\"email\" aria-label=\"email\"></div><button class=\"btn btn-primary rounded-box px-space-md py-space-xs min-h-12 font-semibold w-full\" type=\"submit\">Subscribe</button>{% endform %}"
 },
 {
  "component": "Form",
  "category": "Forms",
  "label": "Contact Form",
  "description": "A standard 'get in touch' form — name, email, message.",
  "snippet": "{% form 'contact' %}<div class=\"flex flex-col w-full gap-container\"><input id=\"ph-input-blk_2\" class=\"p-(--input-padding) w-full border-solid border-(length:--border) border-(--input-border-color) rounded-field bg-(--input-bg-color) text-(--input-text-color) placeholder:text-(--input-placeholder-color)\" type=\"text\" name=\"name\" placeholder=\"Your name\" autocomplete=\"name\" aria-label=\"name\"><input id=\"ph-input-blk_3\" class=\"p-(--input-padding) w-full border-solid border-(length:--border) border-(--input-border-color) rounded-field bg-(--input-bg-color) text-(--input-text-color) placeholder:text-(--input-placeholder-color)\" type=\"email\" name=\"email\" placeholder=\"your@email.com\" autocomplete=\"email\" aria-label=\"email\"><textarea id=\"ph-input-blk_4\" class=\"p-(--input-padding) w-full border-solid border-(length:--border) border-(--input-border-color) rounded-field bg-(--input-bg-color) text-(--input-text-color) placeholder:text-(--input-placeholder-color)\" name=\"message\" placeholder=\"Your message...\" aria-label=\"message\"></textarea></div><button class=\"btn btn-primary rounded-box px-space-md py-space-xs min-h-12 font-semibold w-full\" type=\"submit\">Send Message</button>{% endform %}"
 },
 {
  "component": "FormElement",
  "category": "Forms",
  "label": "Textarea",
  "description": "A single form field — text, email, dropdown, checkbox, etc.",
  "snippet": "<textarea id=\"ph-input-blk_0\" class=\"p-(--input-padding) w-full border-solid border-(length:--border) border-(--input-border-color) rounded-field bg-(--input-bg-color) text-(--input-text-color) :text-[color:var(--input-placeholder-color)] focus:ring-(length:--input-focus-ring) focus:ring-(--input-focus-ring-color) focus:outline-none\" name=\"message\" placeholder=\"Enter your message...\" aria-label=\"message\"></textarea>"
 },
 {
  "component": "FormElement",
  "category": "Forms",
  "label": "Input",
  "description": "A single form field — text, email, dropdown, checkbox, etc.",
  "snippet": "<input id=\"ph-input-blk_0\" class=\"p-(--input-padding) w-full border-solid border-(length:--border) border-(--input-border-color) rounded-field bg-(--input-bg-color) text-(--input-text-color) :text-[color:var(--input-placeholder-color)] focus:ring-(length:--input-focus-ring) focus:ring-(--input-focus-ring-color) focus:outline-none\" type=\"text\" name=\"text\" placeholder=\"Enter text...\" aria-label=\"text\">"
 },
 {
  "component": "FormElement",
  "category": "Forms",
  "label": "Email",
  "description": "A single form field — text, email, dropdown, checkbox, etc.",
  "snippet": "<input id=\"ph-input-blk_0\" class=\"p-(--input-padding) w-full border-solid border-(length:--border) border-(--input-border-color) rounded-field bg-(--input-bg-color) text-(--input-text-color) :text-[color:var(--input-placeholder-color)] focus:ring-(length:--input-focus-ring) focus:ring-(--input-focus-ring-color) focus:outline-none\" type=\"email\" name=\"email\" placeholder=\"your@email.com\" autocomplete=\"email\" aria-label=\"email\">"
 },
 {
  "component": "FormElement",
  "category": "Forms",
  "label": "Select",
  "description": "A single form field — text, email, dropdown, checkbox, etc.",
  "snippet": "<select id=\"ph-input-blk_0\" class=\"p-(--input-padding) w-full border-solid border-(length:--border) border-(--input-border-color) rounded-field bg-(--input-bg-color) text-(--input-text-color) :text-[color:var(--input-placeholder-color)] focus:ring-(length:--input-focus-ring) focus:ring-(--input-focus-ring-color) focus:outline-none\" name=\"select\" placeholder=\"Choose an option...\" aria-label=\"select\"></select>"
 },
 {
  "component": "FormElement",
  "category": "Forms",
  "label": "Checkbox",
  "description": "A single form field — text, email, dropdown, checkbox, etc.",
  "snippet": "<div style=\"width: 100%\"><label for=\"ph-input-blk_0\" class=\"block text-sm font-medium mb-1\">I agree</label><input id=\"ph-input-blk_0\" class=\"size-4 accent-(--input-focus-ring-color)\" type=\"checkbox\" name=\"agree\" aria-label=\"I agree\"></div>"
 },
 {
  "component": "FormElement",
  "category": "Forms",
  "label": "Radio",
  "description": "A single form field — text, email, dropdown, checkbox, etc.",
  "snippet": "<div style=\"width: 100%\"><label for=\"ph-input-blk_0\" class=\"block text-sm font-medium mb-1\">Option</label><input id=\"ph-input-blk_0\" class=\"size-4 accent-(--input-focus-ring-color)\" type=\"radio\" name=\"choice\" aria-label=\"Option\"></div>"
 },
 {
  "component": "FormElement",
  "category": "Forms",
  "label": "Number",
  "description": "A single form field — text, email, dropdown, checkbox, etc.",
  "snippet": "<input id=\"ph-input-blk_0\" class=\"p-(--input-padding) w-full border-solid border-(length:--border) border-(--input-border-color) rounded-field bg-(--input-bg-color) text-(--input-text-color) :text-[color:var(--input-placeholder-color)] focus:ring-(length:--input-focus-ring) focus:ring-(--input-focus-ring-color) focus:outline-none\" type=\"number\" name=\"number\" placeholder=\"0\" aria-label=\"number\">"
 },
 {
  "component": "FormElement",
  "category": "Forms",
  "label": "Date",
  "description": "A single form field — text, email, dropdown, checkbox, etc.",
  "snippet": "<input id=\"ph-input-blk_0\" class=\"p-(--input-padding) w-full border-solid border-(length:--border) border-(--input-border-color) rounded-field bg-(--input-bg-color) text-(--input-text-color) :text-[color:var(--input-placeholder-color)] focus:ring-(length:--input-focus-ring) focus:ring-(--input-focus-ring-color) focus:outline-none\" type=\"date\" name=\"date\" aria-label=\"date\">"
 },
 {
  "component": "FormElement",
  "category": "Forms",
  "label": "File",
  "description": "A single form field — text, email, dropdown, checkbox, etc.",
  "snippet": "<input id=\"ph-input-blk_0\" class=\"w-full text-sm file:mr-4 file:rounded file:border-0 file:bg-(--input-bg-color) file:px-space-sm file:py-space-xs file:text-sm file:font-medium\" type=\"file\" name=\"file\" aria-label=\"file\">"
 },
 {
  "component": "FormElement",
  "category": "Forms",
  "label": "Range",
  "description": "A single form field — text, email, dropdown, checkbox, etc.",
  "snippet": "<input id=\"ph-input-blk_0\" class=\"w-full accent-(--input-focus-ring-color)\" type=\"range\" name=\"range\" min=\"0\" max=\"100\" aria-label=\"range\">"
 },
 {
  "component": "Video",
  "category": "Media",
  "label": "Video",
  "description": "Embed a video from YouTube, Vimeo, or similar.",
  "snippet": "<div role=\"region\" aria-label=\"Video: https://example.com/video.mp4\"><video src=\"https://example.com/video.mp4\" class=\"w-full h-full flex overflow-hidden\" title=\"url video https://example.com/video.mp4\" playsinline controls preload=\"metadata\"></video></div>"
 },
 {
  "component": "Audio",
  "category": "Media",
  "label": "Audio",
  "description": "An audio player you can drop a track into.",
  "snippet": "<div role=\"region\" aria-label=\"Audio: https://example.com/audio.mp3\"><audio src=\"https://example.com/audio.mp3\" class=\"w-full flex\" controls preload=\"metadata\" style=\"width: 100%\">Your browser does not support the audio element.</audio></div>"
 },
 {
  "component": "Embed",
  "category": "Embeds",
  "label": "Custom HTML",
  "description": "Drop in custom HTML or a third-party widget.",
  "snippet": "<div class=\"w-full\" role=\"region\" aria-label=\"Embedded content\"><!-- Paste HTML, iframe, or script code... --></div>"
 },
 {
  "component": "Embed",
  "category": "Embeds",
  "label": "Calendly",
  "description": "Drop in custom HTML or a third-party widget.",
  "snippet": "<div class=\"w-full\" role=\"region\" aria-label=\"Embedded content\"><div class=\"calendly-inline-widget\" data-url=\"https://calendly.com/your-name/meeting\" style=\"min-width:320px;height:700px;\"></div>\n<script type=\"text/javascript\" src=\"https://assets.calendly.com/assets/external/widget.js\" async></script></div>"
 },
 {
  "component": "Embed",
  "category": "Embeds",
  "label": "Cal.com",
  "description": "Drop in custom HTML or a third-party widget.",
  "snippet": "<div class=\"w-full\" role=\"region\" aria-label=\"Embedded content\"><div id=\"cal-embed\" style=\"width:100%;height:700px;overflow:auto;\"></div>\n<script type=\"text/javascript\">\n(function(C,A,L){let p=function(a,ar){a.q.push(ar)};let d=C.document;C.Cal=C.Cal||function(){let cal=C.Cal;let ar=arguments;if(!cal.loaded){cal.ns={};cal.q=cal.q||[];d.head.appendChild(d.createElement(\"script\")).src=A;cal.loaded=true;}if(ar[0]===\"init\"){cal.ns[ar[1]]=cal.ns[ar[1]]||{q:[]};return void p(cal.ns[ar[1]],ar);}p(cal,ar);};})(window,\"https://app.cal.com/embed/embed.js\");\nCal(\"init\",{origin:\"https://cal.com\"});\nCal(\"inline\",{elementOrSelector:\"#cal-embed\",calLink:\"your-name/meeting\",layout:\"month_view\"});\n</script></div>"
 },
 {
  "component": "Embed",
  "category": "Embeds",
  "label": "Stripe",
  "description": "Drop in custom HTML or a third-party widget.",
  "snippet": "<div class=\"w-full\" role=\"region\" aria-label=\"Embedded content\"><!-- Paste your Stripe Buy Button code... --></div>"
 },
 {
  "component": "Embed",
  "category": "Embeds",
  "label": "Gumroad",
  "description": "Drop in custom HTML or a third-party widget.",
  "snippet": "<div class=\"w-full\" role=\"region\" aria-label=\"Embedded content\"><a class=\"gumroad-button\" href=\"https://yourname.gumroad.com/l/product\">Buy on Gumroad</a>\n<script src=\"https://gumroad.com/js/gumroad.js\"></script></div>"
 },
 {
  "component": "Embed",
  "category": "Embeds",
  "label": "Ko-fi",
  "description": "Drop in custom HTML or a third-party widget.",
  "snippet": "<div class=\"w-full\" role=\"region\" aria-label=\"Embedded content\"><iframe id=\"kofiframe\" src=\"https://ko-fi.com/yourname/?hidefeed=true&widget=true&embed=true\" style=\"border:none;width:100%;padding:4px;\" height=\"712\" title=\"Ko-fi\"></iframe></div>"
 },
 {
  "component": "Embed",
  "category": "Embeds",
  "label": "Typeform",
  "description": "Drop in custom HTML or a third-party widget.",
  "snippet": "<div class=\"w-full\" role=\"region\" aria-label=\"Embedded content\"><div data-tf-live=\"formId\" style=\"width:100%;height:600px;\"></div>\n<script src=\"//embed.typeform.com/next/embed.js\"></script></div>"
 },
 {
  "component": "Embed",
  "category": "Embeds",
  "label": "Tally",
  "description": "Drop in custom HTML or a third-party widget.",
  "snippet": "<div class=\"w-full\" role=\"region\" aria-label=\"Embedded content\"><iframe data-tally-src=\"https://tally.so/embed/formId?alignLeft=1&hideTitle=1&dynamicHeight=1\" loading=\"lazy\" width=\"100%\" height=\"500\" frameborder=\"0\" marginheight=\"0\" marginwidth=\"0\" title=\"Tally Form\"></iframe>\n<script>var d=document,w=\"https://tally.so/widgets/embed.js\",v=function(){\"undefined\"!=typeof Tally?Tally.loadEmbeds():d.querySelectorAll(\"iframe[data-tally-src]:not([src])\").forEach((function(e){e.src=e.dataset.tallySrc}))};if(\"undefined\"!=typeof Tally)v();else if(d.querySelector('script[src=\"'+w+'\"]')==null){var s=d.createElement(\"script\");s.src=w;s.onload=v;s.onerror=v;d.body.appendChild(s);}</script></div>"
 },
 {
  "component": "Embed",
  "category": "Embeds",
  "label": "Mailchimp",
  "description": "Drop in custom HTML or a third-party widget.",
  "snippet": "<div class=\"w-full\" role=\"region\" aria-label=\"Embedded content\"><!-- Paste your Mailchimp embed code... --></div>"
 },
 {
  "component": "Embed",
  "category": "Embeds",
  "label": "Spotify",
  "description": "Drop in custom HTML or a third-party widget.",
  "snippet": "<div class=\"w-full\" role=\"region\" aria-label=\"Embedded content\"><iframe style=\"border-radius:12px\" src=\"https://open.spotify.com/embed/track/... or /playlist/...\" width=\"100%\" height=\"352\" frameBorder=\"0\" allowfullscreen=\"\" allow=\"autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture\" loading=\"lazy\"></iframe></div>"
 },
 {
  "component": "Embed",
  "category": "Embeds",
  "label": "Instagram",
  "description": "Drop in custom HTML or a third-party widget.",
  "snippet": "<div class=\"w-full\" role=\"region\" aria-label=\"Embedded content\"><blockquote class=\"instagram-media\" data-instgrm-permalink=\"https://www.instagram.com/p/postId/\" data-instgrm-version=\"14\" style=\"width:100%;\"></blockquote>\n<script async src=\"//www.instagram.com/embed.js\"></script></div>"
 },
 {
  "component": "Embed",
  "category": "Embeds",
  "label": "Twitter / X",
  "description": "Drop in custom HTML or a third-party widget.",
  "snippet": "<div class=\"w-full\" role=\"region\" aria-label=\"Embedded content\"><blockquote class=\"twitter-tweet\"><a href=\"https://twitter.com/user/status/tweetId\"></a></blockquote>\n<script async src=\"https://platform.twitter.com/widgets.js\" charset=\"utf-8\"></script></div>"
 },
 {
  "component": "Embed",
  "category": "Embeds",
  "label": "Google Calendar",
  "description": "Drop in custom HTML or a third-party widget.",
  "snippet": "<div class=\"w-full\" role=\"region\" aria-label=\"Embedded content\"><!-- Your Google Calendar embed URL or calendar ID --></div>"
 },
 {
  "component": "Embed",
  "category": "Embeds",
  "label": "Crisp Chat",
  "description": "Drop in custom HTML or a third-party widget.",
  "snippet": "<div class=\"w-full\" role=\"region\" aria-label=\"Embedded content\"><!-- Your Crisp Website ID (e.g. abc12345-...) --></div>"
 },
 {
  "component": "Map",
  "category": "Media",
  "label": "Map",
  "description": "A map you can drag, zoom, and pin places on.",
  "snippet": "<div class=\"overflow-hidden w-full aspect-video overflow-hidden\" role=\"region\" aria-label=\"Map\" data-map=\"{&quot;lat&quot;:51.505,&quot;lng&quot;:-0.09}\"></div>"
 },
 {
  "component": "Map",
  "category": "Media",
  "label": "Static Map",
  "description": "A map you can drag, zoom, and pin places on.",
  "snippet": "<div class=\"overflow-hidden w-full aspect-video overflow-hidden\" role=\"region\" aria-label=\"Map\" data-map=\"{&quot;lat&quot;:51.505,&quot;lng&quot;:-0.09}\"></div>"
 },
 {
  "component": "Map",
  "category": "Media",
  "label": "Map BG",
  "description": "A map you can drag, zoom, and pin places on.",
  "snippet": "<div class=\"overflow-hidden w-full aspect-video overflow-hidden\" role=\"region\" aria-label=\"Map\" data-map=\"{&quot;lat&quot;:51.505,&quot;lng&quot;:-0.09,&quot;grayscale&quot;:true}\"></div>"
 },
 {
  "component": "MapPoint",
  "category": "Media",
  "label": "MapPoint",
  "description": "A pin you drop on a map.",
  "snippet": "<address data-lat=\"0\" data-lng=\"0\"></address>"
 },
 {
  "component": "MapPath",
  "category": "Media",
  "label": "MapPath",
  "description": "A route line you draw across a map.",
  "snippet": "<span data-path=\"51.505,-0.09\n51.51,-0.1\" data-dashed=\"true\"></span>"
 }
];
