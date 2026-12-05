# Printavo browser sync

**Retired.** Use the website's footer **Sync** link for manual spreadsheet imports. No schedule is active. Remove this extension in Chrome; reloading this version also clears its alarms. The website no longer accepts browser-helper writes. The instructions below describe the former workflow only.

One-time setup in the Chrome profile where you use Printavo:

1. Open `chrome://extensions` and turn on Developer mode.
2. Click **Load unpacked** and select this `sync-helper` folder.
3. The options page opens. Leave **Local new-site** selected and click **Sync now**.
4. Keep Chrome, this computer, and the local site running. Automatic checks run every five minutes. Customers' open pages refresh once per minute.

The toolbar badge shows ✓ after success or ! after a failure. Open the extension's options for the last successful time and error. If Printavo logs out, sign in in this same Chrome profile, then click the extension's toolbar button to retry.

Only three fields leave Printavo: invoice number, the four allowed statuses, and production due date. The cutoff is December 3, 2026. All matching orders are read through every page before the previous snapshot is replaced. Incomplete reads retain the previous snapshot. No API key or copied login cookies are required.

`local-config.js` is generated locally and contains the write token. Do not commit or publish it. The extension folder is excluded from cloud uploads.

For a deployed site, deploy the Firebase `getOrderStatuses` and `syncOrderStatuses` functions, set the same `ORDER_STATUS_SYNC_TOKEN` secret in Firebase, set the website's server environment `ORDER_STATUS_PUBLIC_URL` to `https://us-central1-imageonsd-af038.cloudfunctions.net/getOrderStatuses`, and select Firebase here. Do not select Firebase until those steps are complete. The public read endpoint never includes the write token.
