# Responsive QA

Check a local or staging build with test accounts and sample data. Do not use
production accounts to run state-changing checks.

| Area | Checks |
| --- | --- |
| Public site | Open the home page, catalog, provider listings and detail pages, and informational pages. Try the mobile menu and search controls. |
| Sign-in and registration | Check customer and provider registration, regular and admin sign-in, focus rings, and readability with the mobile keyboard open. |
| Customer workspace | Check booking fields and slots on a provider profile. Open a sample notification and confirm it shows only the linked booking. |
| Provider workspace | Check dashboard sections, profile and document fields, booking cards, and the weekly availability editor. |
| Admin workspace | Check the overview, directory, provider review, booking filters, categories, and service settings. The phone directory should show provider cards; wide tables elsewhere should scroll independently and be keyboard focusable. |

Try 320 and 390 px (phones), 768 px (tablet), and 1024 and 1440 px (desktop).
Look for page-level horizontal scrolling, overlapping content, and clipped
controls. Include long account names, email addresses, and filenames. Test
portrait and a short landscape viewport. Press Escape in open menus and
confirm focus returns to the trigger; tab through the workspace drawer to
check focus stays inside it when open.
