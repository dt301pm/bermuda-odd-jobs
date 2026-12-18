# Bermuda Odd Jobs (demo)

A first working demo of an odd-jobs app for Bermuda. People offering help (babysitters, gardeners, handymen, tutors and so on) have profiles. Customers post jobs. Workers apply with a short message, the customer replies in the app, picks someone, and leaves a review afterwards. There are no payments in the app.

## What you can try

- **Welcome screen**: the app opens by asking whether you're looking for work or need help, then takes you to the right dashboard. Workers see the jobs available with a big "Make my profile" button. Customers see the people offering their services with a big "Post a job" button.
- **Browse jobs** and filter by type of work or parish.
- **Browse helpers** and open a profile: photo, about, background, qualifications, star rating and reviews (good and bad).
- **Post a job** as a customer: date, start and end time, parish, details, and an optional expected pay in BD$.
- **Apply** as a worker with a short message. This starts a private conversation.
- **Message** back and forth (for example, to share an address).
- **Choose** a worker for the job, then **leave a review** (1 to 5 stars plus comments).
- **Edit your profile**, including uploading a profile photo.

Because this is a demo there are no passwords. Use the **“Viewing as”** box at the top right to switch between sample customers and workers, so you can see both sides.

## Running it on a Windows computer

You only need to do steps 1 and 2 once.

1. **Install Node.js.** Go to <https://nodejs.org>, download the version marked **LTS**, and run the installer, clicking “Next” through the defaults.
2. **Download this app.** On the GitHub page for this repository, click the green **Code** button, then **Download ZIP**. Open the downloaded ZIP, click **Extract all**, and pick somewhere easy like your Desktop.
3. **Start it.** Open the extracted folder and double-click **`start.bat`**. A black window opens and your web browser should open at <http://localhost:3000>. If the browser doesn't open by itself, type that address in.
4. **Stop it.** Close the black window.

If Windows shows a blue “Windows protected your PC” box when you double-click `start.bat`, click **More info**, then **Run anyway**. That appears because the file was downloaded from the internet.

**Starting again with fresh sample data:** double-click **`reset-sample-data.bat`**, then `start.bat` again. Anything you added (new jobs, messages, reviews) is saved in `data/db.json` until you reset.

## For the developer

- Plain Node.js (18+) with **no dependencies**: `npm start` runs it, `npm test` runs a quick end-to-end check of the API, `npm run reset` reloads the sample data.
- `server.js`: a small HTTP server and JSON API. Data is stored in `data/db.json` (set `DB_FILE` to use another path). Sample data is in `seed.js`, with dates worked out relative to today.
- `public/`: the front end, in vanilla HTML/CSS/JS with hash routing.
- The server listens on `127.0.0.1` only.

**This is a demo, not something to put live as it stands.** Before it goes public it needs:

- proper accounts and login (right now “who you are” is a cookie anyone can change)
- a real database instead of a JSON file
- photos stored as files rather than inside the data
- moderation and reporting for reviews and messages
- a privacy policy and terms of use
- notifications (email or push) when someone applies or replies
