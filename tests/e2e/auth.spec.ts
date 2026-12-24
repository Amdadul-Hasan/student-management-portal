import { expect, test } from "@playwright/test";
import { ADMIN_PASSWORD, ADMIN_USERNAME } from "./env";

// These tests start logged out (the other specs share the login from global setup).
test.use({ storageState: { cookies: [], origins: [] } });

async function logIn(
  page: import("@playwright/test").Page,
  username: string,
  password: string,
) {
  await page.goto("/login");
  await page.getByPlaceholder("Username").fill(username);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

test("unauthenticated visit redirects to login", async ({ page }) => {
  await page.goto("/students");
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("heading", { name: /Instructor Login/ }),
  ).toBeVisible();
});

test("unauthenticated API call is rejected with the error envelope", async ({
  request,
}) => {
  const res = await request.get("/api/students");
  expect(res.status()).toBe(401);
  expect(await res.json()).toEqual({
    success: false,
    data: null,
    error: "Not authenticated",
  });
});

test("wrong password shows an error and stays on login", async ({ page }) => {
  await logIn(page, ADMIN_USERNAME, "not-the-password");
  await expect(page.getByText("Invalid credentials")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("correct login reaches the app", async ({ page }) => {
  await logIn(page, ADMIN_USERNAME, ADMIN_PASSWORD);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});

test("logout returns to login and protects the app again", async ({ page }) => {
  await logIn(page, ADMIN_USERNAME, ADMIN_PASSWORD);
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});

test("login page shows Google sign-in link and readable OAuth errors", async ({
  page,
}) => {
  await page.goto("/login");
  const googleLink = page.getByRole("link", { name: "Sign in with Google" });
  await expect(googleLink).toBeVisible();
  await expect(googleLink).toHaveAttribute("href", "/api/auth/google");

  await page.goto("/login?error=google_denied");
  await expect(page.getByRole("alert")).toHaveText(
    "Google sign-in was cancelled.",
  );
});
