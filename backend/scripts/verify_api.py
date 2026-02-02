#!/usr/bin/env python3
"""
AI Money Tracker - API Verification Script

Comprehensive API testing script that verifies all backend endpoints
are working correctly and returning expected responses.

Usage:
    python verify_api.py                                    # Run against production
    python verify_api.py --url http://localhost:4001        # Run against local
    python verify_api.py --verbose                          # Verbose output
    python verify_api.py --email user@example.com --password pass  # Custom credentials
"""

import argparse
import json
import sys
import time
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple
from dataclasses import dataclass, asdict
from enum import Enum

try:
    import requests
except ImportError:
    print("Error: 'requests' library is required. Install with: pip install requests")
    sys.exit(1)


# ============================================================================
# Configuration
# ============================================================================

DEFAULT_BASE_URL = "https://ai-money-tracker.onrender.com"
DEFAULT_EMAIL = "demo@moneytracker.com"
DEFAULT_PASSWORD = "DemoPass123!"
REQUEST_TIMEOUT = 30  # seconds


class TestStatus(Enum):
    PASS = "PASS"
    FAIL = "FAIL"
    SKIP = "SKIP"


@dataclass
class TestResult:
    module: str
    method: str
    endpoint: str
    status: TestStatus
    status_code: Optional[int]
    duration_ms: int
    error: Optional[str] = None
    response_preview: Optional[str] = None


# ============================================================================
# API Test Client
# ============================================================================

class APITestClient:
    def __init__(self, base_url: str, verbose: bool = False):
        self.base_url = base_url.rstrip('/')
        self.verbose = verbose
        self.session = requests.Session()
        self.results: List[TestResult] = []
        self.test_data: Dict[str, Any] = {}  # Store created test data IDs
        
    def log(self, message: str):
        if self.verbose:
            print(f"  [DEBUG] {message}")
    
    def request(
        self, 
        method: str, 
        endpoint: str, 
        module: str,
        expected_status: List[int] = [200],
        json_data: Optional[Dict] = None,
        params: Optional[Dict] = None,
        description: str = ""
    ) -> Tuple[TestResult, Optional[Dict]]:
        """Make an API request and record the result."""
        url = f"{self.base_url}{endpoint}"
        start_time = time.time()
        
        try:
            response = self.session.request(
                method=method,
                url=url,
                json=json_data,
                params=params,
                timeout=REQUEST_TIMEOUT
            )
            duration_ms = int((time.time() - start_time) * 1000)
            
            # Parse response
            response_data = None
            if response.status_code != 204 and response.content:
                try:
                    response_data = response.json()
                except json.JSONDecodeError:
                    response_data = {"raw": response.text[:200]}
            
            # Check status
            if response.status_code in expected_status:
                status = TestStatus.PASS
                error = None
            else:
                status = TestStatus.FAIL
                error = f"Expected {expected_status}, got {response.status_code}"
                if response_data and isinstance(response_data, dict):
                    error += f": {response_data.get('message', response_data.get('error', ''))}"
            
            # Create response preview
            preview = None
            if response_data and self.verbose:
                preview = json.dumps(response_data, indent=2)[:500]
            
            result = TestResult(
                module=module,
                method=method,
                endpoint=endpoint,
                status=status,
                status_code=response.status_code,
                duration_ms=duration_ms,
                error=error,
                response_preview=preview
            )
            
            self.results.append(result)
            self.log(f"{method} {endpoint} -> {response.status_code} ({duration_ms}ms)")
            
            return result, response_data
            
        except requests.exceptions.Timeout:
            duration_ms = int((time.time() - start_time) * 1000)
            result = TestResult(
                module=module,
                method=method,
                endpoint=endpoint,
                status=TestStatus.FAIL,
                status_code=None,
                duration_ms=duration_ms,
                error="Request timeout"
            )
            self.results.append(result)
            return result, None
            
        except requests.exceptions.ConnectionError as e:
            duration_ms = int((time.time() - start_time) * 1000)
            result = TestResult(
                module=module,
                method=method,
                endpoint=endpoint,
                status=TestStatus.FAIL,
                status_code=None,
                duration_ms=duration_ms,
                error=f"Connection error: {str(e)[:100]}"
            )
            self.results.append(result)
            return result, None
            
        except Exception as e:
            duration_ms = int((time.time() - start_time) * 1000)
            result = TestResult(
                module=module,
                method=method,
                endpoint=endpoint,
                status=TestStatus.FAIL,
                status_code=None,
                duration_ms=duration_ms,
                error=f"Error: {str(e)[:100]}"
            )
            self.results.append(result)
            return result, None


# ============================================================================
# Test Modules
# ============================================================================

def test_health(client: APITestClient) -> bool:
    """Test health endpoints (no auth required)."""
    print("\n[Health] Testing health endpoints...")
    
    # Basic health
    result, data = client.request("GET", "/health", "Health")
    
    # Detailed health
    result, data = client.request("GET", "/health/detailed", "Health")
    
    return all(r.status == TestStatus.PASS for r in client.results[-2:])


def test_auth(client: APITestClient, email: str, password: str) -> bool:
    """Test authentication endpoints."""
    print("\n[Auth] Testing authentication...")
    
    # Login
    result, data = client.request(
        "POST", "/api/v1/auth/login", "Auth",
        json_data={"email": email, "password": password}
    )
    
    if result.status != TestStatus.PASS:
        print(f"  ERROR: Login failed - {result.error}")
        return False
    
    # Get current user
    result, data = client.request("GET", "/api/v1/auth/me", "Auth")
    
    if result.status == TestStatus.PASS and data:
        user = data.get('user', {})
        print(f"  Logged in as: {user.get('email', 'unknown')}")
    
    return result.status == TestStatus.PASS


def test_categories(client: APITestClient) -> bool:
    """Test categories endpoints."""
    print("\n[Categories] Testing categories...")
    
    # Get all categories
    result, data = client.request("GET", "/api/v1/categories", "Categories")
    
    # Get expense categories
    result, data = client.request(
        "GET", "/api/v1/categories", "Categories",
        params={"type": "expense"}
    )
    
    # Create test category
    result, data = client.request(
        "POST", "/api/v1/categories", "Categories",
        expected_status=[200, 201],
        json_data={
            "name": f"API Test Category {int(time.time())}",
            "type": "expense",
            "icon": "test",
            "color": "#FF5733"
        }
    )
    
    if result.status == TestStatus.PASS and data:
        category_id = data.get('category', {}).get('id')
        if category_id:
            client.test_data['category_id'] = category_id
            
            # Get category by ID
            result, _ = client.request(
                "GET", f"/api/v1/categories/{category_id}", "Categories"
            )
            
            # Delete test category
            result, _ = client.request(
                "DELETE", f"/api/v1/categories/{category_id}", "Categories",
                expected_status=[200, 204]
            )
    
    return True


def test_transactions(client: APITestClient) -> bool:
    """Test transactions endpoints."""
    print("\n[Transactions] Testing transactions...")
    
    # Get all transactions
    result, data = client.request(
        "GET", "/api/v1/transactions", "Transactions",
        params={"page": 1, "limit": 10}
    )
    
    # Get categories for transaction creation
    _, cat_data = client.request("GET", "/api/v1/categories", "Transactions")
    category_id = None
    if cat_data and cat_data.get('categories'):
        category_id = cat_data['categories'][0].get('id')
    
    if category_id:
        # Create test transaction
        result, data = client.request(
            "POST", "/api/v1/transactions", "Transactions",
            expected_status=[200, 201],
            json_data={
                "amount": 99.99,
                "type": "expense",
                "categoryId": category_id,
                "description": "API Test Transaction",
                "merchant": "Test Merchant",
                "occurredAt": datetime.now().strftime("%Y-%m-%dT%H:%M:%S.000Z")
            }
        )
        
        if result.status == TestStatus.PASS and data:
            tx_id = data.get('transaction', {}).get('id')
            if tx_id:
                client.test_data['transaction_id'] = tx_id
                
                # Get transaction by ID
                result, _ = client.request(
                    "GET", f"/api/v1/transactions/{tx_id}", "Transactions"
                )
                
                # Update transaction
                result, _ = client.request(
                    "PATCH", f"/api/v1/transactions/{tx_id}", "Transactions",
                    json_data={"description": "Updated API Test Transaction"}
                )
                
                # Delete transaction
                result, _ = client.request(
                    "DELETE", f"/api/v1/transactions/{tx_id}", "Transactions",
                    expected_status=[200, 204]
                )
    
    return True


def test_analytics(client: APITestClient) -> bool:
    """Test analytics endpoints."""
    print("\n[Analytics] Testing analytics...")
    
    # Summary
    result, data = client.request(
        "GET", "/api/v1/analytics/summary", "Analytics",
        params={"period": "monthly"}
    )
    
    if result.status == TestStatus.PASS and data:
        print(f"  Summary: Income={data.get('income', 0)}, Expenses={data.get('expenses', 0)}")
    
    # Categories breakdown
    result, _ = client.request(
        "GET", "/api/v1/analytics/categories", "Analytics"
    )
    
    # Trends
    result, _ = client.request(
        "GET", "/api/v1/analytics/trends", "Analytics",
        params={"interval": "month"}
    )
    
    # Top merchants
    result, _ = client.request(
        "GET", "/api/v1/analytics/top-merchants", "Analytics",
        params={"limit": 5}
    )
    
    return True


def test_budgets(client: APITestClient) -> bool:
    """Test budgets endpoints."""
    print("\n[Budgets] Testing budgets...")
    
    # Get all budgets
    result, data = client.request("GET", "/api/v1/budgets", "Budgets")
    
    # Get budget summary
    result, _ = client.request("GET", "/api/v1/budgets/summary", "Budgets")
    
    # Get categories for budget creation
    _, cat_data = client.request("GET", "/api/v1/categories", "Budgets")
    category_id = None
    if cat_data and cat_data.get('categories'):
        for cat in cat_data['categories']:
            if cat.get('type') == 'expense':
                category_id = cat.get('id')
                break
    
    if category_id:
        # Create test budget (409 is acceptable if budget already exists for category)
        result, data = client.request(
            "POST", "/api/v1/budgets", "Budgets",
            expected_status=[200, 201, 409],
            json_data={
                "name": f"API Test Budget {int(time.time())}",
                "amountLimit": 1000,
                "period": "monthly",
                "categoryId": category_id,
                "startDate": datetime.now().strftime("%Y-%m-%dT%H:%M:%S.000Z")
            }
        )
        
        if result.status == TestStatus.PASS and data:
            budget_id = data.get('budget', {}).get('id')
            if budget_id:
                client.test_data['budget_id'] = budget_id
                
                # Get budget by ID
                result, _ = client.request(
                    "GET", f"/api/v1/budgets/{budget_id}", "Budgets"
                )
                
                # Update budget
                result, _ = client.request(
                    "PATCH", f"/api/v1/budgets/{budget_id}", "Budgets",
                    json_data={"amount": 1500}
                )
                
                # Delete budget
                result, _ = client.request(
                    "DELETE", f"/api/v1/budgets/{budget_id}", "Budgets",
                    expected_status=[200, 204]
                )
    
    return True


def test_recurring(client: APITestClient) -> bool:
    """Test recurring endpoints."""
    print("\n[Recurring] Testing recurring rules...")
    
    # Get all recurring rules
    result, data = client.request("GET", "/api/v1/recurring", "Recurring")
    
    # Get scheduler status
    result, _ = client.request("GET", "/api/v1/recurring/scheduler/status", "Recurring")
    
    # Get categories for recurring rule creation
    _, cat_data = client.request("GET", "/api/v1/categories", "Recurring")
    category_id = None
    if cat_data and cat_data.get('categories'):
        for cat in cat_data['categories']:
            if cat.get('type') == 'expense':
                category_id = cat.get('id')
                break
    
    if category_id:
        # Create test recurring rule
        result, data = client.request(
            "POST", "/api/v1/recurring", "Recurring",
            expected_status=[200, 201],
            json_data={
                "name": f"API Test Recurring {int(time.time())}",
                "amount": 50,
                "type": "expense",
                "frequency": "monthly",
                "categoryId": category_id,
                "startDate": datetime.now().strftime("%Y-%m-%dT%H:%M:%S.000Z"),
                "description": "Test recurring expense"
            }
        )
        
        if result.status == TestStatus.PASS and data:
            rule_id = data.get('rule', {}).get('id')
            if rule_id:
                client.test_data['recurring_id'] = rule_id
                
                # Get rule by ID
                result, _ = client.request(
                    "GET", f"/api/v1/recurring/{rule_id}", "Recurring"
                )
                
                # Pause rule
                result, _ = client.request(
                    "POST", f"/api/v1/recurring/{rule_id}/pause", "Recurring"
                )
                
                # Resume rule
                result, _ = client.request(
                    "POST", f"/api/v1/recurring/{rule_id}/resume", "Recurring"
                )
                
                # Update rule
                result, _ = client.request(
                    "PATCH", f"/api/v1/recurring/{rule_id}", "Recurring",
                    json_data={"amount": 75}
                )
                
                # Delete rule
                result, _ = client.request(
                    "DELETE", f"/api/v1/recurring/{rule_id}", "Recurring",
                    expected_status=[200, 204]
                )
    
    return True


def test_search(client: APITestClient) -> bool:
    """Test search endpoints."""
    print("\n[Search] Testing search...")
    
    # Search suggestions
    result, _ = client.request(
        "GET", "/api/v1/search/suggestions", "Search",
        params={"q": "food"}
    )
    
    # Keyword search
    result, _ = client.request(
        "GET", "/api/v1/search", "Search",
        params={"query": "grocery", "mode": "keyword"}
    )
    
    # Get saved searches
    result, _ = client.request("GET", "/api/v1/search/saved", "Search")
    
    # Create saved search
    result, data = client.request(
        "POST", "/api/v1/search/saved", "Search",
        expected_status=[200, 201],
        json_data={
            "name": f"API Test Search {int(time.time())}",
            "query": "test query",
            "filters": {}
        }
    )
    
    if result.status == TestStatus.PASS and data:
        search_id = data.get('savedSearch', {}).get('id')
        if search_id:
            # Delete saved search
            result, _ = client.request(
                "DELETE", f"/api/v1/search/saved/{search_id}", "Search",
                expected_status=[200, 204]
            )
    
    return True


def test_assistant(client: APITestClient) -> bool:
    """Test AI assistant endpoints."""
    print("\n[Assistant] Testing AI assistant...")
    
    # Get models
    result, data = client.request("GET", "/api/v1/assistant/models", "Assistant")
    
    if result.status == TestStatus.PASS and data:
        models = data.get('models', [])
        print(f"  Available models: {len(models)}")
    
    # Get conversations
    result, _ = client.request("GET", "/api/v1/assistant/conversations", "Assistant")
    
    # Create conversation
    result, data = client.request(
        "POST", "/api/v1/assistant/conversations", "Assistant",
        expected_status=[200, 201],
        json_data={"title": f"API Test Conversation {int(time.time())}"}
    )
    
    if result.status == TestStatus.PASS and data:
        conv_id = data.get('conversation', {}).get('id')
        if conv_id:
            client.test_data['conversation_id'] = conv_id
            
            # Get messages
            result, _ = client.request(
                "GET", f"/api/v1/assistant/conversations/{conv_id}/messages", "Assistant"
            )
            
            # Send message (this may take a while due to AI processing)
            print("  Sending test message to AI (may take a few seconds)...")
            result, data = client.request(
                "POST", f"/api/v1/assistant/conversations/{conv_id}/message", "Assistant",
                json_data={"text": "What is my total spending?", "model": "gpt-4o-mini"}
            )
            
            if result.status == TestStatus.PASS:
                print("  AI response received successfully")
            
            # Delete conversation
            result, _ = client.request(
                "DELETE", f"/api/v1/assistant/conversations/{conv_id}", "Assistant",
                expected_status=[200, 204]
            )
    
    return True


def test_forecast(client: APITestClient) -> bool:
    """Test forecast endpoints."""
    print("\n[Forecast] Testing forecast...")
    
    # Get latest forecast
    result, data = client.request("GET", "/api/v1/forecast/latest", "Forecast")
    
    # Get insights
    result, _ = client.request("GET", "/api/v1/forecast/insights", "Forecast")
    
    # Get recommendations
    result, _ = client.request("GET", "/api/v1/forecast/recommendations", "Forecast")
    
    # Get seasonality analysis
    result, _ = client.request("GET", "/api/v1/forecast/seasonality", "Forecast")
    
    # Get anomalies
    result, _ = client.request("GET", "/api/v1/forecast/anomalies", "Forecast")
    
    # Get recurring forecast
    result, _ = client.request("GET", "/api/v1/forecast/recurring", "Forecast")
    
    # Get confidence analysis
    result, _ = client.request("GET", "/api/v1/forecast/confidence", "Forecast")
    
    # Get cache stats
    result, _ = client.request("GET", "/api/v1/forecast/cache-stats", "Forecast")
    
    # Run forecast (POST)
    result, _ = client.request(
        "POST", "/api/v1/forecast/run", "Forecast",
        expected_status=[200, 201]
    )
    
    return True


def test_gamification(client: APITestClient) -> bool:
    """Test gamification endpoints."""
    print("\n[Gamification] Testing gamification...")
    
    # Get streak
    result, data = client.request("GET", "/api/v1/gamification/streak", "Gamification")
    
    # Get streak status
    result, data = client.request("GET", "/api/v1/gamification/streak/status", "Gamification")
    
    if result.status == TestStatus.PASS and data:
        streak = data.get('currentStreak', 0)
        print(f"  Current streak: {streak} days")
    
    # Get user badges
    result, data = client.request("GET", "/api/v1/gamification/badges", "Gamification")
    
    if result.status == TestStatus.PASS and data:
        badges = data.get('badges', [])
        print(f"  Earned badges: {len(badges)}")
    
    # Get all available badges
    result, _ = client.request("GET", "/api/v1/gamification/badges/all", "Gamification")
    
    # Get stats
    result, _ = client.request("GET", "/api/v1/gamification/stats", "Gamification")
    
    return True


# ============================================================================
# Report Generation
# ============================================================================

def print_results(results: List[TestResult], duration: float):
    """Print test results to console."""
    print("\n" + "=" * 60)
    print("  TEST RESULTS")
    print("=" * 60)
    
    # Group by module
    modules: Dict[str, List[TestResult]] = {}
    for r in results:
        if r.module not in modules:
            modules[r.module] = []
        modules[r.module].append(r)
    
    for module, module_results in modules.items():
        print(f"\n[{module}]")
        for r in module_results:
            status_icon = "✓" if r.status == TestStatus.PASS else "✗" if r.status == TestStatus.FAIL else "○"
            status_color = "\033[92m" if r.status == TestStatus.PASS else "\033[91m" if r.status == TestStatus.FAIL else "\033[93m"
            reset = "\033[0m"
            
            endpoint_display = f"{r.method} {r.endpoint}"
            padding = "." * max(1, 45 - len(endpoint_display))
            
            print(f"  {endpoint_display} {padding} {status_color}{status_icon} {r.status.value}{reset} ({r.duration_ms}ms)")
            
            if r.error and r.status == TestStatus.FAIL:
                print(f"    └─ {r.error}")
    
    # Summary
    passed = sum(1 for r in results if r.status == TestStatus.PASS)
    failed = sum(1 for r in results if r.status == TestStatus.FAIL)
    skipped = sum(1 for r in results if r.status == TestStatus.SKIP)
    total = len(results)
    
    print("\n" + "=" * 60)
    print("  SUMMARY")
    print("=" * 60)
    print(f"  Total Tests:  {total}")
    print(f"  \033[92mPassed:\033[0m       {passed}")
    print(f"  \033[91mFailed:\033[0m       {failed}")
    if skipped > 0:
        print(f"  \033[93mSkipped:\033[0m      {skipped}")
    print(f"  Duration:     {duration:.2f}s")
    print(f"  Success Rate: {(passed/total*100) if total > 0 else 0:.1f}%")
    print("=" * 60)
    
    return passed, failed


def generate_json_report(results: List[TestResult], base_url: str, duration: float) -> Dict:
    """Generate JSON report."""
    passed = sum(1 for r in results if r.status == TestStatus.PASS)
    failed = sum(1 for r in results if r.status == TestStatus.FAIL)
    
    report = {
        "timestamp": datetime.now().isoformat(),
        "base_url": base_url,
        "summary": {
            "total": len(results),
            "passed": passed,
            "failed": failed,
            "success_rate": round(passed / len(results) * 100, 1) if results else 0,
            "duration_seconds": round(duration, 2)
        },
        "results": [
            {
                "module": r.module,
                "method": r.method,
                "endpoint": r.endpoint,
                "status": r.status.value,
                "status_code": r.status_code,
                "duration_ms": r.duration_ms,
                "error": r.error
            }
            for r in results
        ]
    }
    
    return report


# ============================================================================
# Main
# ============================================================================

def main():
    parser = argparse.ArgumentParser(
        description="AI Money Tracker API Verification Script"
    )
    parser.add_argument(
        "--url", "-u",
        default=DEFAULT_BASE_URL,
        help=f"Base URL of the API (default: {DEFAULT_BASE_URL})"
    )
    parser.add_argument(
        "--email", "-e",
        default=DEFAULT_EMAIL,
        help=f"Email for authentication (default: {DEFAULT_EMAIL})"
    )
    parser.add_argument(
        "--password", "-p",
        default=DEFAULT_PASSWORD,
        help="Password for authentication"
    )
    parser.add_argument(
        "--verbose", "-v",
        action="store_true",
        help="Enable verbose output"
    )
    parser.add_argument(
        "--output", "-o",
        default="api_test_report.json",
        help="Output file for JSON report (default: api_test_report.json)"
    )
    parser.add_argument(
        "--skip-assistant",
        action="store_true",
        help="Skip AI assistant tests (they can be slow)"
    )
    
    args = parser.parse_args()
    
    print("=" * 60)
    print("  AI Money Tracker - API Verification")
    print("=" * 60)
    print(f"  Base URL: {args.url}")
    print(f"  Email:    {args.email}")
    print(f"  Verbose:  {args.verbose}")
    print("=" * 60)
    
    client = APITestClient(args.url, verbose=args.verbose)
    start_time = time.time()
    
    try:
        # Test health (no auth required)
        if not test_health(client):
            print("\nERROR: Health check failed. Is the server running?")
            print(f"  Tried to connect to: {args.url}")
            sys.exit(1)
        
        # Test authentication
        if not test_auth(client, args.email, args.password):
            print("\nERROR: Authentication failed. Check credentials.")
            sys.exit(1)
        
        # Test all modules
        test_categories(client)
        test_transactions(client)
        test_analytics(client)
        test_budgets(client)
        test_recurring(client)
        test_search(client)
        
        if not args.skip_assistant:
            test_assistant(client)
        else:
            print("\n[Assistant] Skipped (--skip-assistant flag)")
        
        test_forecast(client)
        test_gamification(client)
        
        # Logout
        client.request("POST", "/api/v1/auth/logout", "Auth", expected_status=[200, 204])
        
    except KeyboardInterrupt:
        print("\n\nTest interrupted by user.")
    
    duration = time.time() - start_time
    
    # Print results
    passed, failed = print_results(client.results, duration)
    
    # Generate JSON report
    report = generate_json_report(client.results, args.url, duration)
    
    with open(args.output, 'w') as f:
        json.dump(report, f, indent=2)
    
    print(f"\n  JSON report saved to: {args.output}")
    
    # Exit with error code if any tests failed
    sys.exit(0 if failed == 0 else 1)


if __name__ == "__main__":
    main()
