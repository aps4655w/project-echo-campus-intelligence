# Start here: make ECHO fully shared

The ECHO page is live at <https://echo-campus-intelligence.vercel.app>. The API is deployed too, but the shared Firestore database is not active yet: Vercel reports that the saved Firebase service-account JSON does not contain `"type": "service_account"`. Follow these steps without sending the private key to anyone.

## 1. Fix the Firebase key in Vercel

1. Open the [Firebase Console](https://console.firebase.google.com/) and select the project you connected to ECHO.
2. Select the gear icon, then **Project settings → Service accounts**.
3. Select **Generate new private key** and confirm. Firebase downloads a JSON file to your computer. Keep this file private; do not add it to GitHub and do not send it in chat.
4. Open the downloaded JSON file in Notepad. Confirm it is a complete JSON object and includes a line like `"type": "service_account"`. The `project_id` value must match the Firebase project you selected.
5. Open Vercel's [Environment Variables page](https://vercel.com/aditya-6715/echo-campus-intelligence/settings/environment-variables).
6. Edit `FIREBASE_SERVICE_ACCOUNT_JSON`. Set the value to the *entire contents* of the downloaded JSON file, including the opening and closing braces. Do not paste only the `private_key`, a file path, or an extra pair of quote marks around the whole JSON.
7. Make sure `FIREBASE_PROJECT_ID` matches the `project_id` in the same file, and both variables are enabled for **Production**. Save the changes.
8. In Vercel, open **Deployments**, choose the latest production deployment, then choose **Redeploy**.
9. Visit <https://echo-campus-intelligence.vercel.app/api/health>. A working shared database returns JSON with `"ok": true` and `"storage": "firestore"`.

Firebase's Admin SDK uses a service-account JSON key for a server outside Google's hosting environment. Keep the key private and store it in Vercel's environment variables, not in the repository. See [Firebase's service-account setup](https://firebase.google.com/docs/admin/setup).

## 2. Find the code and share the app

The public GitHub repository now contains the source code: <https://github.com/aps4655w/project-echo-campus-intelligence>. You can open it on GitHub to read or download the files. The source ZIP, `Project_ECHO_2.0_Source.zip`, is also included with this guide. It contains a safe `.env.example` with placeholders and no Firebase private key.

The main code areas are `frontend/` (the app screen), `backend/` (API and data storage), `nlp/` (report text matching), `ml/` (groups, priority, and trends), and `llm/` (optional AI explanations). Keep Firebase keys and other real secrets out of the public repository.

Share this URL with teammates or judges: <https://echo-campus-intelligence.vercel.app>. The browser app is hosted on Vercel. Reports will sync between devices after the Firestore health check in step 1 succeeds.

## 3. Check that two devices share reports

After `/api/health` reports Firestore:

1. Open the live site on a computer and on a phone, using the same URL.
2. Submit a test report on one device.
3. Wait about 10 seconds or refresh the other device. The new report should appear there too.

The app uses Firestore for shared reports. Its sample campus reports are synthetic demo data.
