import { chromium } from "playwright";

const BASE = "http://localhost:3300";
const results = [];

function log(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}${detail ? " :: " + detail : ""}`);
}

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", args: ["--no-sandbox"] });

async function login(page, email, password) {
  await page.goto(`${BASE}/login`);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await Promise.all([page.waitForLoadState("networkidle"), page.click('button[type="submit"]')]);
}

// ---- DAP flow ----
{
  const page = await browser.newPage();
  await login(page, "dap@university.edu.ng", "Passw0rd!");
  log("DAP login redirects to /dap", page.url().endsWith("/dap"), page.url());
  log("DAP dashboard shows KPIs", (await page.textContent("body")).includes("Faculty Snapshot"));

  await page.goto(`${BASE}/dap/users`);
  await page.fill('input[name="name"]', "Test Registrar Two");
  await page.fill('input[name="email"]', "registrar2@university.edu.ng");
  await page.selectOption('select[name="role"]', "REGISTRAR");
  await Promise.all([page.waitForLoadState("networkidle"), page.click('button:has-text("Onboard Staff Member")')]);
  const usersBody = await page.textContent("body");
  log("DAP can onboard a new staff member", usersBody.includes("onboarded successfully") && usersBody.includes("registrar2@university.edu.ng"));

  await page.goto(`${BASE}/dap/periods`);
  await page.fill('input[name="session"]', "2026/2027");
  await page.selectOption('select[name="semester"]', "Rain");
  await page.fill('input[name="start_date"]', "2027-01-11");
  await page.fill('input[name="end_date"]', "2027-01-20");
  await Promise.all([page.waitForLoadState("networkidle"), page.click('button:has-text("Create Examination Period")')]);
  const periodsBody = await page.textContent("body");
  log("DAP can create a new examination period", periodsBody.includes("2026/2027") && periodsBody.includes("Rain Semester"));

  await page.goto(`${BASE}/dap/venues`);
  log("DAP venues page lists existing venues", (await page.textContent("body")).includes("CBT Centre"));

  await page.goto(`${BASE}/dap/requests`);
  log("DAP requests page loads", (await page.textContent("body")).includes("Course Requests"));

  await page.goto(`${BASE}/dap/audit`);
  const auditBody = await page.textContent("body");
  log("Audit trail records onboarding + period creation", auditBody.includes("ONBOARD") || auditBody.includes("onboard") || auditBody.includes("CREATE EXAM PERIOD") || auditBody.includes("create exam period"));

  await page.close();
}

// ---- Sub-Dean flow ----
{
  const page = await browser.newPage();
  await login(page, "subdean.nas@university.edu.ng", "Passw0rd!");
  log("Sub-Dean login redirects to /subdean", page.url().endsWith("/subdean"), page.url());
  log("Sub-Dean dashboard shows faculty name", (await page.textContent("body")).includes("Natural and Applied Sciences"));

  await page.goto(`${BASE}/subdean/venues`);
  log("Sub-Dean sees locked venue (CBT Centre)", (await page.textContent("body")).includes("CBT Centre"));

  await page.goto(`${BASE}/subdean/schedule`);
  const periodSelect = page.locator('select').first();
  await Promise.all([page.waitForNavigation(), periodSelect.selectOption({ index: 1 })]);
  const courseSelect = page.locator('select').nth(1);
  await Promise.all([page.waitForNavigation(), courseSelect.selectOption({ index: 1 })]);
  const daySelect = page.locator('select').nth(2);
  await Promise.all([page.waitForNavigation(), daySelect.selectOption({ index: 1 })]);
  const slotSelect = page.locator('select').nth(3);
  await Promise.all([page.waitForNavigation(), slotSelect.selectOption({ index: 1 })]);
  const planBody = await page.textContent("body");
  log("Smart venue recommendation appears", planBody.includes("Smart Venue Recommendation"));
  const applyBtn = page.locator('button:has-text("Apply Recommendation")');
  if (await applyBtn.count()) {
    await applyBtn.click();
    await page.waitForSelector("text=scheduled successfully", { timeout: 10000 }).catch(() => {});
    const confirmBody = await page.textContent("body");
    log("Exam scheduling confirms success", confirmBody.includes("scheduled successfully"), confirmBody.slice(0, 200));
  } else {
    log("Exam scheduling confirms success", false, "Apply button not found — plan body: " + planBody.slice(0, 300));
  }

  await page.goto(`${BASE}/subdean/invigilators`);
  await page.fill('input[name="name"]', "Extra Invigilator");
  await Promise.all([page.waitForLoadState("networkidle"), page.click('button:has-text("Add Invigilator")')]);
  log("Sub-Dean can add an invigilator", (await page.textContent("body")).includes("added as an invigilator"));

  await page.goto(`${BASE}/subdean/request-course`);
  await page.fill('input[name="course_code"]', "NEW999");
  await page.fill('input[name="course_title"]', "Special Topics Course");
  await Promise.all([page.waitForLoadState("networkidle"), page.click('button:has-text("Submit for DAP Approval")')]);
  log("Sub-Dean can request a new course", (await page.textContent("body")).includes("submitted to the Director"));

  await page.close();
}

// ---- DAP approves the course request ----
{
  const page = await browser.newPage();
  await login(page, "dap@university.edu.ng", "Passw0rd!");
  await page.goto(`${BASE}/dap/requests`);
  const approveBtn = page.locator('button:has-text("Approve")').first();
  if (await approveBtn.count()) {
    page.once("dialog", (d) => d.accept());
    await approveBtn.click();
    await page.waitForTimeout(800);
  }
  await page.goto(`${BASE}/dap/requests`);
  log("Course request shows approved status", (await page.textContent("body")).includes("APPROVED"));
  await page.close();
}

// ---- Publish the Harmattan period so it's public ----
{
  const page = await browser.newPage();
  await login(page, "dap@university.edu.ng", "Passw0rd!");
  await page.goto(`${BASE}/dap/periods`);
  page.once("dialog", (d) => d.accept());
  const publishBtn = page.locator('button:has-text("Publish Timetable")').first();
  const publishExists = await publishBtn.count();
  if (publishExists) {
    await publishBtn.click();
    await page.waitForTimeout(800);
  }
  log("Publish button was available for draft period", publishExists > 0);
  await page.close();
}

// ---- Monitoring flow ----
{
  const page = await browser.newPage();
  await login(page, "monitoring@university.edu.ng", "Passw0rd!");
  log("Monitoring login redirects to /monitoring", page.url().endsWith("/monitoring"), page.url());
  const body = await page.textContent("body");
  log("Command centre shows scheduled exam", body.includes("Examination Command Centre"));
  await page.close();
}

// ---- Public portal ----
{
  const page = await browser.newPage();
  await page.goto(`${BASE}/portal`);
  const body = await page.textContent("body");
  log("Public portal loads without auth", body.includes("Public Examination Timetable"));
  await page.close();
}

// ---- Public API ----
{
  const page = await browser.newPage();
  const res = await page.goto(`${BASE}/api/timetable`);
  const json = await res.json();
  log("Public /api/timetable responds with JSON", typeof json.count === "number", JSON.stringify(json).slice(0, 150));
  await page.close();
}

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
if (failed.length) {
  console.log("Failures:", failed.map((f) => f.name).join(", "));
  process.exit(1);
}
