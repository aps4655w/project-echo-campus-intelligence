# Start here: make ECHO fully shared

The ECHO page is live at <https://echo-campus-intelligence.vercel.app>. Its API is deployed too, but the shared Firestore database is not active yet: Vercel reports that the saved Firebase service-account JSON does not contain `"type": "service_account"`. Follow these steps without sending the private key to anyone.

## 1. Fix the Firebase key in Vercel

1. Open the [Firebase Console](https://console.firebase.google.com/) and select the project you connected to ECHO.
2. Select the gear icon, then **Project settings → Service accounts**.
3. Select **Generate new private key** and confirm. Firebase downloads a JSON file to your computer. Keep this file private; do not add it to GitHub and do not send it in chat.
4. Open the downloaded JSON file in Notepad. Confirm it is a complete JSON object and includes a line like `"type": "service_account"`. The `project_id` value in that file must match the Firebase project you selected.
5. Open Vercel, select the **echo-campus-intelligence** project, then select **Settings → Environment Variables**.
6. Edit `FIREBASE_SERVICE_ACCOUNT_JSON`. Set the value to the *entire contents* of the downloaded JSON file, including the opening and closing braces. Do not paste only the `private_key`, a file path, or an extra pair of quote marks around the whole JSON.
7. Make sure `FIREBASE_PROJECT_ID` matches the `project_id` in the same file, and that both variables are enabled for **Production**. Save the changes.
8. In Vercel, open **Deployments**, choose the latest production deployment, then choose **Redeploy**.
9. Visit <https://echo-campus-intelligence.vercel.app/api/health>. A working shared database returns JSON with `"ok": true` and `"storage": "firestore"`.

Firebase's Admin SDK uses a service-account JSON key for a server outside Google's hosting environment. Keep the key private and store it in Vercel's environment variables, not in the repository. See [Firebase's service-account setup](https://firebase.google.com/docs/admin/setup).

## 2. Allow the GitHub connection to publish the source

The public repository is <https://github.com/aps4655w/project-echo-campus-intelligence>, but it is still empty. The connected GitHub tool returned `403 Resource not accessible by integration` when I tried to publish files, and the local Git checkout has no GitHub sign-in available.

In Codex's GitHub connection settings, reconnect or edit the GitHub connection and allow **Contents: read and write** for this repository. Only grant access to this repository. Do not send a password or access token in chat. Then tell Codex: **“GitHub write access is enabled; publish the ECHO source.”**

If you want to publish it yourself, the source ZIP is available as `Project_ECHO_2.0_Source.zip`. It contains the app code and a safe `.env.example`; it does not contain Firebase keys.

## 3. Check that two devices share reports

After `/api/health` reports Firestore:

1. Open the live site on a computer and on a phone, using the same URL.
2. Submit a test report on one device.
3. Wait about 10 seconds or refresh the other device. The new report should appear there too.

The app uses Firestore for shared reports. Its sample campus reports are synthetic demo data.
