from playwright.sync_api import sync_playwright, expect
import time
import os

def run_verification():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        # Use a larger viewport to capture more content
        context = browser.new_context(viewport={'width': 1280, 'height': 1600})
        page = context.new_page()

        # Set mock auth
        os.environ["NEXT_PUBLIC_MOCK_AUTH"] = "true"

        # 1. Start dev server and wait for it
        # (Assuming it's already running or we start it separately)
        # For this script, we assume the server is at http://localhost:3000
        url = "http://localhost:3000"

        try:
            page.goto(f"{url}/login")
            # Wait for mock auth to settle
            page.wait_for_timeout(5000)

            # Navigate to Dashboard
            page.goto(url)
            page.wait_for_load_state("networkidle")

            # Check for Price Alerts (Dashboard)
            # We expect to see "Price Alerts" header if there are mock alerts
            # Dashboard mock data usually includes some watchlist items
            page.screenshot(path="verification/dashboard.png")
            print("Dashboard screenshot saved.")

            # 2. Navigate to Analysis Page
            page.goto(f"{url}/analysis")
            page.wait_for_load_state("networkidle")

            # Perform Analysis for MSFT
            ticker_input = page.get_by_placeholder("ENTER TICKERS")
            ticker_input.fill("MSFT")
            page.get_by_role("button", name="Analyze").click()

            # Wait for results
            page.wait_for_selector("text=Wonderful Business Score", timeout=10000)
            page.wait_for_timeout(2000) # Wait for animations

            # Check for Management Score Grid
            page.screenshot(path="verification/analysis_single.png")
            print("Single Analysis screenshot saved.")

            # Perform Comparison
            ticker_input.fill("AAPL, MSFT, GOOGL")
            page.get_by_role("button", name="Analyze").click()

            # Wait for comparison results
            page.wait_for_selector("text=Rule No. 1 Winner", timeout=10000)
            page.wait_for_timeout(2000)

            page.screenshot(path="verification/analysis_comparison.png")
            print("Comparison Analysis screenshot saved.")

        except Exception as e:
            print(f"Error during verification: {e}")
            page.screenshot(path="verification/error.png")
        finally:
            browser.close()

if __name__ == "__main__":
    run_verification()
