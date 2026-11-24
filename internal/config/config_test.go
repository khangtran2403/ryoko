package config

import (
	"os"
	"strings"
	"testing"
	"time"
)

func TestLoadTokenDurations(t *testing.T) {
	setRequiredSMTPEnv(t)
	t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
	t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
	t.Setenv("ACCESS_TOKEN_TTL_MINUTES", "20")
	t.Setenv("REFRESH_TOKEN_TTL_HOURS", "48")
	t.Setenv("REFRESH_TOKEN_CLEANUP_INTERVAL_HOURS", "6")
	t.Setenv("REFRESH_COOKIE_SECURE", "false")

	loaded, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if loaded.JWT.AccessTTL != 20*time.Minute {
		t.Errorf("AccessTTL = %v, want %v", loaded.JWT.AccessTTL, 20*time.Minute)
	}
	if loaded.JWT.RefreshTTL != 48*time.Hour {
		t.Errorf("RefreshTTL = %v, want %v", loaded.JWT.RefreshTTL, 48*time.Hour)
	}
	if loaded.JWT.CleanupInterval != 6*time.Hour {
		t.Errorf("CleanupInterval = %v, want %v", loaded.JWT.CleanupInterval, 6*time.Hour)
	}
	if loaded.JWT.RefreshCookieSecure {
		t.Error("RefreshCookieSecure = true, want false")
	}
}

func TestLoadAuthLoginRateLimit(t *testing.T) {
	setRequiredSMTPEnv(t)
	t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
	t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
	t.Setenv("AUTH_LOGIN_RATE_LIMIT_REQUESTS", "100")

	loaded, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if loaded.Auth.LoginRateLimitRequests != 100 {
		t.Errorf("Auth.LoginRateLimitRequests = %d, want 100", loaded.Auth.LoginRateLimitRequests)
	}
}

func TestLoadRejectsInvalidAuthLoginRateLimit(t *testing.T) {
	for _, value := range []string{"invalid", "0", "1001"} {
		t.Run(value, func(t *testing.T) {
			setRequiredSMTPEnv(t)
			t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
			t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
			t.Setenv("AUTH_LOGIN_RATE_LIMIT_REQUESTS", value)

			_, err := Load()
			if err == nil || !strings.Contains(err.Error(), "invalid AUTH_LOGIN_RATE_LIMIT_REQUESTS") {
				t.Fatalf("Load() error = %v, want invalid auth login rate limit", err)
			}
		})
	}
}

func TestLoadPaymentConfig(t *testing.T) {
	setRequiredSMTPEnv(t)
	t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
	t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
	t.Setenv("PAYMENT_PROVIDER", "  FaKe  ")
	t.Setenv("PAYMENT_PENDING_TTL_MINUTES", "20")
	t.Setenv("PAYMENT_EXPIRATION_INTERVAL_SECONDS", "45")
	t.Setenv("PAYMENT_EXPIRATION_BATCH_SIZE", "250")
	t.Setenv("PAYMENT_REFUND_INTERVAL_SECONDS", "60")
	t.Setenv("PAYMENT_REFUND_LEASE_SECONDS", "600")
	t.Setenv("PAYMENT_REFUND_RUN_TIMEOUT_SECONDS", "300")
	t.Setenv("PAYMENT_REFUND_BATCH_SIZE", "75")
	t.Setenv("PAYMENT_REFUND_BASE_RETRY_SECONDS", "120")
	t.Setenv("PAYMENT_RECONCILIATION_INTERVAL_SECONDS", "90")
	t.Setenv("PAYMENT_RECONCILIATION_STALE_AFTER_SECONDS", "120")
	t.Setenv("PAYMENT_RECONCILIATION_BATCH_SIZE", "50")
	t.Setenv("PAYMENT_FAKE_CHECKOUT_BASE_URL", "https://app.example.com/payments/fake")
	t.Setenv("PAYMENT_FAKE_WEBHOOK_SECRET", "custom-payment-webhook-secret-at-least-32-bytes")

	loaded, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if loaded.Payment.Provider != "fake" {
		t.Errorf("Payment.Provider = %q, want %q", loaded.Payment.Provider, "fake")
	}
	if loaded.Payment.PendingTTL != 20*time.Minute {
		t.Errorf("Payment.PendingTTL = %v, want %v", loaded.Payment.PendingTTL, 20*time.Minute)
	}
	if loaded.Payment.ExpirationInterval != 45*time.Second {
		t.Errorf("Payment.ExpirationInterval = %v, want %v", loaded.Payment.ExpirationInterval, 45*time.Second)
	}
	if loaded.Payment.ExpirationBatchSize != 250 {
		t.Errorf("Payment.ExpirationBatchSize = %d, want 250", loaded.Payment.ExpirationBatchSize)
	}
	if loaded.Payment.RefundInterval != time.Minute {
		t.Errorf("Payment.RefundInterval = %v, want 1m", loaded.Payment.RefundInterval)
	}
	if loaded.Payment.RefundLeaseDuration != 10*time.Minute {
		t.Errorf("Payment.RefundLeaseDuration = %v, want 10m", loaded.Payment.RefundLeaseDuration)
	}
	if loaded.Payment.RefundRunTimeout != 5*time.Minute {
		t.Errorf("Payment.RefundRunTimeout = %v, want 5m", loaded.Payment.RefundRunTimeout)
	}
	if loaded.Payment.RefundBatchSize != 75 {
		t.Errorf("Payment.RefundBatchSize = %d, want 75", loaded.Payment.RefundBatchSize)
	}
	if loaded.Payment.RefundBaseRetryDelay != 2*time.Minute {
		t.Errorf("Payment.RefundBaseRetryDelay = %v, want 2m", loaded.Payment.RefundBaseRetryDelay)
	}
	if loaded.Payment.ReconciliationInterval != 90*time.Second {
		t.Errorf("Payment.ReconciliationInterval = %v, want 1m30s", loaded.Payment.ReconciliationInterval)
	}
	if loaded.Payment.ReconciliationStaleAfter != 2*time.Minute {
		t.Errorf("Payment.ReconciliationStaleAfter = %v, want 2m", loaded.Payment.ReconciliationStaleAfter)
	}
	if loaded.Payment.ReconciliationBatchSize != 50 {
		t.Errorf("Payment.ReconciliationBatchSize = %d, want 50", loaded.Payment.ReconciliationBatchSize)
	}
	if loaded.Payment.FakeCheckoutBaseURL != "https://app.example.com/payments/fake" {
		t.Errorf("Payment.FakeCheckoutBaseURL = %q", loaded.Payment.FakeCheckoutBaseURL)
	}
	if loaded.Payment.FakeWebhookSecret != "custom-payment-webhook-secret-at-least-32-bytes" {
		t.Error("Payment.FakeWebhookSecret does not match configured value")
	}
}

func TestLoadEmailOutboxConfig(t *testing.T) {
	setRequiredSMTPEnv(t)
	t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
	t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
	t.Setenv("EMAIL_OUTBOX_INTERVAL_SECONDS", "15")
	t.Setenv("EMAIL_OUTBOX_LEASE_SECONDS", "600")
	t.Setenv("EMAIL_OUTBOX_RUN_TIMEOUT_SECONDS", "300")
	t.Setenv("EMAIL_OUTBOX_BATCH_SIZE", "40")
	t.Setenv("EMAIL_OUTBOX_MAX_ATTEMPTS", "8")
	t.Setenv("EMAIL_OUTBOX_BASE_RETRY_SECONDS", "120")
	t.Setenv("EMAIL_OUTBOX_RETENTION_DAYS", "45")
	t.Setenv("EMAIL_OUTBOX_CLEANUP_INTERVAL_HOURS", "12")
	t.Setenv("EMAIL_OUTBOX_CLEANUP_TIMEOUT_SECONDS", "20")

	loaded, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if loaded.EmailOutbox.Interval != 15*time.Second {
		t.Errorf("EmailOutbox.Interval = %v, want 15s", loaded.EmailOutbox.Interval)
	}
	if loaded.EmailOutbox.LeaseDuration != 10*time.Minute {
		t.Errorf("EmailOutbox.LeaseDuration = %v, want 10m", loaded.EmailOutbox.LeaseDuration)
	}
	if loaded.EmailOutbox.RunTimeout != 5*time.Minute {
		t.Errorf("EmailOutbox.RunTimeout = %v, want 5m", loaded.EmailOutbox.RunTimeout)
	}
	if loaded.EmailOutbox.BatchSize != 40 {
		t.Errorf("EmailOutbox.BatchSize = %d, want 40", loaded.EmailOutbox.BatchSize)
	}
	if loaded.EmailOutbox.MaxAttempts != 8 {
		t.Errorf("EmailOutbox.MaxAttempts = %d, want 8", loaded.EmailOutbox.MaxAttempts)
	}
	if loaded.EmailOutbox.BaseRetryDelay != 2*time.Minute {
		t.Errorf("EmailOutbox.BaseRetryDelay = %v, want 2m", loaded.EmailOutbox.BaseRetryDelay)
	}
	if loaded.EmailOutbox.Retention != 45*24*time.Hour {
		t.Errorf("EmailOutbox.Retention = %v, want 45d", loaded.EmailOutbox.Retention)
	}
	if loaded.EmailOutbox.CleanupInterval != 12*time.Hour {
		t.Errorf("EmailOutbox.CleanupInterval = %v, want 12h", loaded.EmailOutbox.CleanupInterval)
	}
	if loaded.EmailOutbox.CleanupTimeout != 20*time.Second {
		t.Errorf("EmailOutbox.CleanupTimeout = %v, want 20s", loaded.EmailOutbox.CleanupTimeout)
	}
}

func TestLoadRejectsInvalidEmailOutboxConfig(t *testing.T) {
	tests := []struct {
		name  string
		key   string
		value string
	}{
		{name: "zero interval", key: "EMAIL_OUTBOX_INTERVAL_SECONDS", value: "0"},
		{name: "zero lease", key: "EMAIL_OUTBOX_LEASE_SECONDS", value: "0"},
		{name: "zero run timeout", key: "EMAIL_OUTBOX_RUN_TIMEOUT_SECONDS", value: "0"},
		{name: "timeout equals lease", key: "EMAIL_OUTBOX_RUN_TIMEOUT_SECONDS", value: "300"},
		{name: "invalid batch", key: "EMAIL_OUTBOX_BATCH_SIZE", value: "invalid"},
		{name: "zero batch", key: "EMAIL_OUTBOX_BATCH_SIZE", value: "0"},
		{name: "large batch", key: "EMAIL_OUTBOX_BATCH_SIZE", value: "1001"},
		{name: "invalid attempts", key: "EMAIL_OUTBOX_MAX_ATTEMPTS", value: "invalid"},
		{name: "zero attempts", key: "EMAIL_OUTBOX_MAX_ATTEMPTS", value: "0"},
		{name: "many attempts", key: "EMAIL_OUTBOX_MAX_ATTEMPTS", value: "101"},
		{name: "zero retry delay", key: "EMAIL_OUTBOX_BASE_RETRY_SECONDS", value: "0"},
		{name: "long retry delay", key: "EMAIL_OUTBOX_BASE_RETRY_SECONDS", value: "86401"},
		{name: "invalid retention", key: "EMAIL_OUTBOX_RETENTION_DAYS", value: "invalid"},
		{name: "zero retention", key: "EMAIL_OUTBOX_RETENTION_DAYS", value: "0"},
		{name: "long retention", key: "EMAIL_OUTBOX_RETENTION_DAYS", value: "3651"},
		{name: "zero cleanup interval", key: "EMAIL_OUTBOX_CLEANUP_INTERVAL_HOURS", value: "0"},
		{name: "zero cleanup timeout", key: "EMAIL_OUTBOX_CLEANUP_TIMEOUT_SECONDS", value: "0"},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			setRequiredSMTPEnv(t)
			t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
			t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
			t.Setenv(test.key, test.value)

			_, err := Load()
			if err == nil {
				t.Fatal("Load() returned nil error")
			}
			if !strings.Contains(err.Error(), test.key) {
				t.Errorf("error = %q, want key %q", err, test.key)
			}
		})
	}
}

func TestLoadStripePaymentConfig(t *testing.T) {
	setRequiredSMTPEnv(t)
	t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
	t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
	t.Setenv("PAYMENT_PROVIDER", "  Stripe  ")
	t.Setenv("STRIPE_SECRET_KEY", "sk_test_example")
	t.Setenv("STRIPE_WEBHOOK_SECRET", "whsec_example")

	loaded, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if loaded.Payment.Provider != "stripe" {
		t.Errorf("Payment.Provider = %q, want %q", loaded.Payment.Provider, "stripe")
	}
	if loaded.Payment.StripeSecretKey != "sk_test_example" {
		t.Error("Payment.StripeSecretKey does not match configured value")
	}
	if loaded.Payment.StripeWebhookSecret != "whsec_example" {
		t.Error("Payment.StripeWebhookSecret does not match configured value")
	}
}

func TestLoadRejectsMissingStripePaymentConfig(t *testing.T) {
	tests := []struct {
		name          string
		secretKey     string
		webhookSecret string
		wantKey       string
	}{
		{name: "missing secret key", webhookSecret: "whsec_example", wantKey: "STRIPE_SECRET_KEY"},
		{name: "missing webhook secret", secretKey: "sk_test_example", wantKey: "STRIPE_WEBHOOK_SECRET"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			setRequiredSMTPEnv(t)
			t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
			t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
			t.Setenv("PAYMENT_PROVIDER", "stripe")
			t.Setenv("STRIPE_SECRET_KEY", tt.secretKey)
			t.Setenv("STRIPE_WEBHOOK_SECRET", tt.webhookSecret)

			_, err := Load()
			if err == nil {
				t.Fatal("Load() returned nil error")
			}
			if !strings.Contains(err.Error(), tt.wantKey) {
				t.Errorf("error = %q, want key %q", err, tt.wantKey)
			}
		})
	}
}

func TestLoadRejectsInvalidPaymentConfig(t *testing.T) {
	tests := []struct {
		name  string
		key   string
		value string
	}{
		{name: "empty provider", key: "PAYMENT_PROVIDER", value: "   "},
		{name: "invalid pending TTL", key: "PAYMENT_PENDING_TTL_MINUTES", value: "invalid"},
		{name: "zero pending TTL", key: "PAYMENT_PENDING_TTL_MINUTES", value: "0"},
		{name: "zero expiration interval", key: "PAYMENT_EXPIRATION_INTERVAL_SECONDS", value: "0"},
		{name: "invalid expiration batch size", key: "PAYMENT_EXPIRATION_BATCH_SIZE", value: "invalid"},
		{name: "zero expiration batch size", key: "PAYMENT_EXPIRATION_BATCH_SIZE", value: "0"},
		{name: "large expiration batch size", key: "PAYMENT_EXPIRATION_BATCH_SIZE", value: "1001"},
		{name: "zero refund interval", key: "PAYMENT_REFUND_INTERVAL_SECONDS", value: "0"},
		{name: "zero refund lease", key: "PAYMENT_REFUND_LEASE_SECONDS", value: "0"},
		{name: "zero refund timeout", key: "PAYMENT_REFUND_RUN_TIMEOUT_SECONDS", value: "0"},
		{name: "refund timeout equals lease", key: "PAYMENT_REFUND_RUN_TIMEOUT_SECONDS", value: "300"},
		{name: "invalid refund batch size", key: "PAYMENT_REFUND_BATCH_SIZE", value: "invalid"},
		{name: "zero refund batch size", key: "PAYMENT_REFUND_BATCH_SIZE", value: "0"},
		{name: "large refund batch size", key: "PAYMENT_REFUND_BATCH_SIZE", value: "1001"},
		{name: "zero refund retry delay", key: "PAYMENT_REFUND_BASE_RETRY_SECONDS", value: "0"},
		{name: "long refund retry delay", key: "PAYMENT_REFUND_BASE_RETRY_SECONDS", value: "86401"},
		{name: "zero reconciliation interval", key: "PAYMENT_RECONCILIATION_INTERVAL_SECONDS", value: "0"},
		{name: "zero reconciliation stale after", key: "PAYMENT_RECONCILIATION_STALE_AFTER_SECONDS", value: "0"},
		{name: "invalid reconciliation batch size", key: "PAYMENT_RECONCILIATION_BATCH_SIZE", value: "invalid"},
		{name: "zero reconciliation batch size", key: "PAYMENT_RECONCILIATION_BATCH_SIZE", value: "0"},
		{name: "large reconciliation batch size", key: "PAYMENT_RECONCILIATION_BATCH_SIZE", value: "1001"},
		{name: "relative fake checkout URL", key: "PAYMENT_FAKE_CHECKOUT_BASE_URL", value: "/payments/fake"},
		{name: "unsupported fake checkout scheme", key: "PAYMENT_FAKE_CHECKOUT_BASE_URL", value: "ftp://example.com/payments/fake"},
		{name: "fake checkout URL with credentials", key: "PAYMENT_FAKE_CHECKOUT_BASE_URL", value: "https://user@example.com/payments/fake"},
		{name: "fake checkout URL with fragment", key: "PAYMENT_FAKE_CHECKOUT_BASE_URL", value: "https://example.com/payments/fake#fragment"},
		{name: "short fake webhook secret", key: "PAYMENT_FAKE_WEBHOOK_SECRET", value: "too-short"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			setRequiredSMTPEnv(t)
			t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
			t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
			t.Setenv(tt.key, tt.value)

			_, err := Load()
			if err == nil {
				t.Fatal("Load() returned nil error")
			}
			if !strings.Contains(err.Error(), tt.key) {
				t.Errorf("error = %q, want key %q", err, tt.key)
			}
		})
	}
}

func TestLoadRejectsFakePaymentProviderInProduction(t *testing.T) {
	setRequiredSMTPEnv(t)
	t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
	t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
	t.Setenv("ENV", "production")
	t.Setenv("PAYMENT_PROVIDER", "fake")

	_, err := Load()
	if err == nil {
		t.Fatal("Load() returned nil error")
	}
	if !strings.Contains(err.Error(), "PAYMENT_PROVIDER=fake") {
		t.Errorf("error = %q, want fake-provider production rejection", err)
	}
}

func TestLoadDatabasePoolDefaults(t *testing.T) {
	setRequiredSMTPEnv(t)
	t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
	t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
	t.Chdir(t.TempDir())

	for _, key := range []string{
		"DB_MAX_CONNS",
		"DB_MIN_CONNS",
		"DB_MAX_CONN_LIFETIME_MINUTES",
		"DB_MAX_CONN_IDLE_TIME_MINUTES",
		"DB_HEALTH_CHECK_PERIOD_SECONDS",
	} {
		unsetDatabaseEnvForTest(t, key)
	}

	loaded, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if loaded.Database.MaxConns != 20 {
		t.Errorf("MaxConns = %d, want 20", loaded.Database.MaxConns)
	}
	if loaded.Database.MinConns != 2 {
		t.Errorf("MinConns = %d, want 2", loaded.Database.MinConns)
	}
	if loaded.Database.MaxConnLifetime != time.Hour {
		t.Errorf("MaxConnLifetime = %v, want %v", loaded.Database.MaxConnLifetime, time.Hour)
	}
	if loaded.Database.MaxConnIdleTime != 30*time.Minute {
		t.Errorf("MaxConnIdleTime = %v, want %v", loaded.Database.MaxConnIdleTime, 30*time.Minute)
	}
	if loaded.Database.HealthCheckPeriod != time.Minute {
		t.Errorf("HealthCheckPeriod = %v, want %v", loaded.Database.HealthCheckPeriod, time.Minute)
	}
}

func TestLoadDatabasePoolOverrides(t *testing.T) {
	setRequiredSMTPEnv(t)
	t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
	t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
	t.Setenv("DB_MAX_CONNS", "40")
	t.Setenv("DB_MIN_CONNS", "5")
	t.Setenv("DB_MAX_CONN_LIFETIME_MINUTES", "120")
	t.Setenv("DB_MAX_CONN_IDLE_TIME_MINUTES", "15")
	t.Setenv("DB_HEALTH_CHECK_PERIOD_SECONDS", "30")

	loaded, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if loaded.Database.MaxConns != 40 || loaded.Database.MinConns != 5 {
		t.Errorf("connections = min %d, max %d; want min 5, max 40", loaded.Database.MinConns, loaded.Database.MaxConns)
	}
	if loaded.Database.MaxConnLifetime != 2*time.Hour ||
		loaded.Database.MaxConnIdleTime != 15*time.Minute ||
		loaded.Database.HealthCheckPeriod != 30*time.Second {
		t.Errorf("unexpected database durations: %+v", loaded.Database)
	}
}

func TestLoadRejectsInvalidDatabasePoolConfig(t *testing.T) {
	tests := []struct {
		name  string
		key   string
		value string
	}{
		{name: "non-numeric max", key: "DB_MAX_CONNS", value: "many"},
		{name: "zero max", key: "DB_MAX_CONNS", value: "0"},
		{name: "excessive max", key: "DB_MAX_CONNS", value: "1001"},
		{name: "negative min", key: "DB_MIN_CONNS", value: "-1"},
		{name: "min exceeds max", key: "DB_MIN_CONNS", value: "21"},
		{name: "invalid lifetime", key: "DB_MAX_CONN_LIFETIME_MINUTES", value: "invalid"},
		{name: "zero idle time", key: "DB_MAX_CONN_IDLE_TIME_MINUTES", value: "0"},
		{name: "negative health period", key: "DB_HEALTH_CHECK_PERIOD_SECONDS", value: "-1"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			setRequiredSMTPEnv(t)
			t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
			t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
			t.Setenv("DB_MAX_CONNS", "20")
			t.Setenv("DB_MIN_CONNS", "2")
			t.Setenv("DB_MAX_CONN_LIFETIME_MINUTES", "60")
			t.Setenv("DB_MAX_CONN_IDLE_TIME_MINUTES", "30")
			t.Setenv("DB_HEALTH_CHECK_PERIOD_SECONDS", "60")
			t.Setenv(tt.key, tt.value)

			_, err := Load()
			if err == nil {
				t.Fatal("Load() returned nil error")
			}
			if !strings.Contains(err.Error(), tt.key) {
				t.Errorf("error = %q, want key %q", err, tt.key)
			}
		})
	}
}

func unsetDatabaseEnvForTest(t *testing.T, key string) {
	t.Helper()
	originalValue, existed := os.LookupEnv(key)
	if err := os.Unsetenv(key); err != nil {
		t.Fatalf("unset %s: %v", key, err)
	}
	t.Cleanup(func() {
		if existed {
			_ = os.Setenv(key, originalValue)
			return
		}
		_ = os.Unsetenv(key)
	})
}

func TestLoadRejectsInvalidTokenDurations(t *testing.T) {
	tests := []struct {
		name  string
		key   string
		value string
	}{
		{name: "invalid access TTL", key: "ACCESS_TOKEN_TTL_MINUTES", value: "abc"},
		{name: "zero refresh TTL", key: "REFRESH_TOKEN_TTL_HOURS", value: "0"},
		{name: "negative cleanup interval", key: "REFRESH_TOKEN_CLEANUP_INTERVAL_HOURS", value: "-1"},
		{name: "invalid refresh cookie secure", key: "REFRESH_COOKIE_SECURE", value: "sometimes"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			setRequiredSMTPEnv(t)
			t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
			t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
			t.Setenv("ACCESS_TOKEN_TTL_MINUTES", "15")
			t.Setenv("REFRESH_TOKEN_TTL_HOURS", "720")
			t.Setenv("REFRESH_TOKEN_CLEANUP_INTERVAL_HOURS", "24")
			t.Setenv(tt.key, tt.value)

			_, err := Load()
			if err == nil {
				t.Fatal("Load() returned nil error")
			}
			if !strings.Contains(err.Error(), tt.key) {
				t.Errorf("error = %q, want key %q", err, tt.key)
			}
		})
	}
}

func TestLoadPasswordResetConfig(t *testing.T) {
	setRequiredSMTPEnv(t)
	t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
	t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
	t.Setenv("PASSWORD_RESET_OTP_TTL_MINUTES", "12")
	t.Setenv("PASSWORD_RESET_TOKEN_TTL_MINUTES", "18")
	t.Setenv("PASSWORD_RESET_REQUEST_COOLDOWN_SECONDS", "90")
	t.Setenv("PASSWORD_RESET_CLEANUP_INTERVAL_HOURS", "8")

	loaded, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if loaded.PasswordReset.Pepper != "test-password-reset-pepper-at-least-32-bytes-long" {
		t.Error("PasswordReset.Pepper does not match configured value")
	}
	if loaded.PasswordReset.OTPTTL != 12*time.Minute {
		t.Errorf("PasswordReset.OTPTTL = %v, want %v", loaded.PasswordReset.OTPTTL, 12*time.Minute)
	}
	if loaded.PasswordReset.TokenTTL != 18*time.Minute {
		t.Errorf("PasswordReset.TokenTTL = %v, want %v", loaded.PasswordReset.TokenTTL, 18*time.Minute)
	}
	if loaded.PasswordReset.RequestCooldown != 90*time.Second {
		t.Errorf("PasswordReset.RequestCooldown = %v, want %v", loaded.PasswordReset.RequestCooldown, 90*time.Second)
	}
	if loaded.PasswordReset.CleanupInterval != 8*time.Hour {
		t.Errorf("PasswordReset.CleanupInterval = %v, want %v", loaded.PasswordReset.CleanupInterval, 8*time.Hour)
	}
}

func TestLoadPasswordResetDefaults(t *testing.T) {
	setRequiredSMTPEnv(t)
	t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
	t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
	t.Chdir(t.TempDir())

	for _, key := range []string{
		"PASSWORD_RESET_OTP_TTL_MINUTES",
		"PASSWORD_RESET_TOKEN_TTL_MINUTES",
		"PASSWORD_RESET_REQUEST_COOLDOWN_SECONDS",
		"PASSWORD_RESET_CLEANUP_INTERVAL_HOURS",
	} {
		originalValue, existed := os.LookupEnv(key)
		if err := os.Unsetenv(key); err != nil {
			t.Fatalf("unset %s: %v", key, err)
		}
		t.Cleanup(func() {
			if existed {
				_ = os.Setenv(key, originalValue)
				return
			}
			_ = os.Unsetenv(key)
		})
	}

	loaded, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if loaded.PasswordReset.OTPTTL != 10*time.Minute {
		t.Errorf("PasswordReset.OTPTTL = %v, want %v", loaded.PasswordReset.OTPTTL, 10*time.Minute)
	}
	if loaded.PasswordReset.TokenTTL != 15*time.Minute {
		t.Errorf("PasswordReset.TokenTTL = %v, want %v", loaded.PasswordReset.TokenTTL, 15*time.Minute)
	}
	if loaded.PasswordReset.RequestCooldown != 60*time.Second {
		t.Errorf("PasswordReset.RequestCooldown = %v, want %v", loaded.PasswordReset.RequestCooldown, 60*time.Second)
	}
	if loaded.PasswordReset.CleanupInterval != 24*time.Hour {
		t.Errorf("PasswordReset.CleanupInterval = %v, want %v", loaded.PasswordReset.CleanupInterval, 24*time.Hour)
	}
}

func TestLoadRejectsInvalidPasswordResetConfig(t *testing.T) {
	tests := []struct {
		name  string
		key   string
		value string
	}{
		{name: "missing pepper", key: "PASSWORD_RESET_PEPPER", value: ""},
		{name: "short pepper", key: "PASSWORD_RESET_PEPPER", value: "too-short"},
		{name: "invalid OTP TTL", key: "PASSWORD_RESET_OTP_TTL_MINUTES", value: "abc"},
		{name: "zero token TTL", key: "PASSWORD_RESET_TOKEN_TTL_MINUTES", value: "0"},
		{name: "negative request cooldown", key: "PASSWORD_RESET_REQUEST_COOLDOWN_SECONDS", value: "-1"},
		{name: "zero cleanup interval", key: "PASSWORD_RESET_CLEANUP_INTERVAL_HOURS", value: "0"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			setRequiredSMTPEnv(t)
			t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
			t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
			t.Setenv("PASSWORD_RESET_OTP_TTL_MINUTES", "10")
			t.Setenv("PASSWORD_RESET_TOKEN_TTL_MINUTES", "15")
			t.Setenv("PASSWORD_RESET_REQUEST_COOLDOWN_SECONDS", "60")
			t.Setenv("PASSWORD_RESET_CLEANUP_INTERVAL_HOURS", "24")
			t.Setenv(tt.key, tt.value)

			_, err := Load()
			if err == nil {
				t.Fatal("Load() returned nil error")
			}
			if !strings.Contains(err.Error(), tt.key) {
				t.Errorf("error = %q, want key %q", err, tt.key)
			}
		})
	}
}

func TestLoadSMTPConfig(t *testing.T) {
	setRequiredSMTPEnv(t)
	t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
	t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
	t.Setenv("SMTP_HOST", "smtp.example.com")
	t.Setenv("SMTP_PORT", "2525")
	t.Setenv("SMTP_USERNAME", "smtp-user")
	t.Setenv("SMTP_PASSWORD", "smtp-password")
	t.Setenv("SMTP_FROM", "noreply@example.com")
	t.Setenv("SMTP_REQUIRE_TLS", "false")
	t.Setenv("SMTP_TIMEOUT_SECONDS", "20")

	loaded, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if loaded.SMTP.Host != "smtp.example.com" || loaded.SMTP.Port != 2525 {
		t.Errorf("SMTP endpoint = %s:%d", loaded.SMTP.Host, loaded.SMTP.Port)
	}
	if loaded.SMTP.Username != "smtp-user" || loaded.SMTP.Password != "smtp-password" {
		t.Error("SMTP credentials do not match configured values")
	}
	if loaded.SMTP.From != "noreply@example.com" {
		t.Errorf("SMTP.From = %q", loaded.SMTP.From)
	}
	if loaded.SMTP.RequireTLS {
		t.Error("SMTP.RequireTLS = true, want false")
	}
	if loaded.SMTP.Timeout != 20*time.Second {
		t.Errorf("SMTP.Timeout = %v, want %v", loaded.SMTP.Timeout, 20*time.Second)
	}
}

func TestLoadRejectsInvalidSMTPConfig(t *testing.T) {
	tests := []struct {
		name  string
		key   string
		value string
	}{
		{name: "missing host", key: "SMTP_HOST", value: ""},
		{name: "invalid port", key: "SMTP_PORT", value: "invalid"},
		{name: "port out of range", key: "SMTP_PORT", value: "70000"},
		{name: "missing from", key: "SMTP_FROM", value: ""},
		{name: "invalid TLS flag", key: "SMTP_REQUIRE_TLS", value: "sometimes"},
		{name: "zero timeout", key: "SMTP_TIMEOUT_SECONDS", value: "0"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
			t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
			setRequiredSMTPEnv(t)
			t.Setenv(tt.key, tt.value)

			_, err := Load()
			if err == nil {
				t.Fatal("Load() returned nil error")
			}
			if !strings.Contains(err.Error(), tt.key) {
				t.Errorf("error = %q, want key %q", err, tt.key)
			}
		})
	}
}

func TestLoadRejectsPartialSMTPCredentials(t *testing.T) {
	t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
	t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
	setRequiredSMTPEnv(t)
	t.Setenv("SMTP_USERNAME", "smtp-user")
	t.Setenv("SMTP_PASSWORD", "")

	_, err := Load()
	if err == nil {
		t.Fatal("Load() returned nil error")
	}
	if !strings.Contains(err.Error(), "SMTP_USERNAME") || !strings.Contains(err.Error(), "SMTP_PASSWORD") {
		t.Errorf("error = %q, want SMTP credential keys", err)
	}
}

func TestLoadOAuthConfig(t *testing.T) {
	t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
	t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
	setRequiredSMTPEnv(t)
	t.Setenv("GOOGLE_CLIENT_ID", "google-client-id")
	t.Setenv("GOOGLE_CLIENT_SECRET", "google-client-secret")
	t.Setenv("GOOGLE_OAUTH_REDIRECT_URL", "https://api.example.com/auth/google/callback")
	t.Setenv("OAUTH_COOKIE_SECRET", "test-oauth-cookie-secret-at-least-32-bytes-long")
	t.Setenv("OAUTH_COOKIE_SECURE", "false")
	t.Setenv("OAUTH_FLOW_TTL_MINUTES", "12")
	t.Setenv("OAUTH_SUCCESS_REDIRECT_URL", "https://app.example.com/auth/callback")
	t.Setenv("OAUTH_LOGIN_CODE_TTL_SECONDS", "90")
	t.Setenv("OAUTH_CLEANUP_INTERVAL_MINUTES", "20")

	loaded, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if loaded.GoogleOAuth.ClientID != "google-client-id" ||
		loaded.GoogleOAuth.ClientSecret != "google-client-secret" ||
		loaded.GoogleOAuth.RedirectURL != "https://api.example.com/auth/google/callback" {
		t.Errorf("GoogleOAuth config = %+v", loaded.GoogleOAuth)
	}
	if loaded.OAuth.CookieSecret != "test-oauth-cookie-secret-at-least-32-bytes-long" {
		t.Error("OAuth.CookieSecret does not match configured value")
	}
	if loaded.OAuth.CookieSecure {
		t.Error("OAuth.CookieSecure = true, want false")
	}
	if loaded.OAuth.FlowTTL != 12*time.Minute {
		t.Errorf("OAuth.FlowTTL = %v, want %v", loaded.OAuth.FlowTTL, 12*time.Minute)
	}
	if loaded.OAuth.SuccessRedirectURL != "https://app.example.com/auth/callback" {
		t.Errorf("OAuth.SuccessRedirectURL = %q", loaded.OAuth.SuccessRedirectURL)
	}
	if loaded.OAuth.LoginCodeTTL != 90*time.Second {
		t.Errorf("OAuth.LoginCodeTTL = %v, want 90s", loaded.OAuth.LoginCodeTTL)
	}
	if loaded.OAuth.CleanupInterval != 20*time.Minute {
		t.Errorf("OAuth.CleanupInterval = %v, want 20m", loaded.OAuth.CleanupInterval)
	}
}

func TestLoadCORSConfig(t *testing.T) {
	setRequiredSMTPEnv(t)
	t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
	t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
	t.Setenv("FRONTEND_ORIGIN", "https://APP.Example.com/")

	loaded, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if loaded.CORS.FrontendOrigin != "https://app.example.com" {
		t.Errorf("CORS.FrontendOrigin = %q", loaded.CORS.FrontendOrigin)
	}
}

func TestLoadRejectsInvalidFrontendOrigin(t *testing.T) {
	for _, origin := range []string{"", "/relative", "ftp://example.com", "https://example.com/path", "https://example.com?query=1"} {
		t.Run(origin, func(t *testing.T) {
			setRequiredSMTPEnv(t)
			t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
			t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
			t.Setenv("FRONTEND_ORIGIN", origin)
			_, err := Load()
			if err == nil || !strings.Contains(err.Error(), "FRONTEND_ORIGIN") {
				t.Errorf("Load() error = %v, want FRONTEND_ORIGIN error", err)
			}
		})
	}
}

func TestLoadRejectsInvalidOAuthConfig(t *testing.T) {
	tests := []struct {
		name  string
		key   string
		value string
	}{
		{name: "missing client ID", key: "GOOGLE_CLIENT_ID", value: ""},
		{name: "missing client secret", key: "GOOGLE_CLIENT_SECRET", value: ""},
		{name: "missing redirect URL", key: "GOOGLE_OAUTH_REDIRECT_URL", value: ""},
		{name: "relative redirect URL", key: "GOOGLE_OAUTH_REDIRECT_URL", value: "/auth/google/callback"},
		{name: "unsupported redirect scheme", key: "GOOGLE_OAUTH_REDIRECT_URL", value: "ftp://example.com/callback"},
		{name: "short cookie secret", key: "OAUTH_COOKIE_SECRET", value: "too-short"},
		{name: "invalid secure flag", key: "OAUTH_COOKIE_SECURE", value: "sometimes"},
		{name: "zero flow TTL", key: "OAUTH_FLOW_TTL_MINUTES", value: "0"},
		{name: "missing success redirect", key: "OAUTH_SUCCESS_REDIRECT_URL", value: ""},
		{name: "relative success redirect", key: "OAUTH_SUCCESS_REDIRECT_URL", value: "/auth/callback"},
		{name: "unsupported success redirect scheme", key: "OAUTH_SUCCESS_REDIRECT_URL", value: "ftp://example.com/callback"},
		{name: "zero login code TTL", key: "OAUTH_LOGIN_CODE_TTL_SECONDS", value: "0"},
		{name: "zero cleanup interval", key: "OAUTH_CLEANUP_INTERVAL_MINUTES", value: "0"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Setenv("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
			t.Setenv("PASSWORD_RESET_PEPPER", "test-password-reset-pepper-at-least-32-bytes-long")
			setRequiredSMTPEnv(t)
			t.Setenv(tt.key, tt.value)

			_, err := Load()
			if err == nil {
				t.Fatal("Load() returned nil error")
			}
			if !strings.Contains(err.Error(), tt.key) {
				t.Errorf("error = %q, want key %q", err, tt.key)
			}
		})
	}
}

func setRequiredSMTPEnv(t *testing.T) {
	t.Helper()
	t.Setenv("SMTP_HOST", "smtp.example.com")
	t.Setenv("SMTP_PORT", "587")
	t.Setenv("SMTP_USERNAME", "")
	t.Setenv("SMTP_PASSWORD", "")
	t.Setenv("SMTP_FROM", "noreply@example.com")
	t.Setenv("SMTP_REQUIRE_TLS", "true")
	t.Setenv("SMTP_TIMEOUT_SECONDS", "10")
	t.Setenv("GOOGLE_CLIENT_ID", "test-google-client-id")
	t.Setenv("GOOGLE_CLIENT_SECRET", "test-google-client-secret")
	t.Setenv("GOOGLE_OAUTH_REDIRECT_URL", "http://localhost:8080/auth/google/callback")
	t.Setenv("OAUTH_COOKIE_SECRET", "test-oauth-cookie-secret-at-least-32-bytes-long")
	t.Setenv("OAUTH_COOKIE_SECURE", "false")
	t.Setenv("OAUTH_FLOW_TTL_MINUTES", "10")
	t.Setenv("OAUTH_SUCCESS_REDIRECT_URL", "http://localhost:3000/auth/callback")
	t.Setenv("OAUTH_LOGIN_CODE_TTL_SECONDS", "120")
	t.Setenv("OAUTH_CLEANUP_INTERVAL_MINUTES", "30")
	t.Setenv("FRONTEND_ORIGIN", "http://localhost:3000")
	t.Setenv("REFRESH_COOKIE_SECURE", "false")
	t.Setenv("ENV", "development")
	t.Setenv("PAYMENT_PROVIDER", "fake")
	t.Setenv("PAYMENT_PENDING_TTL_MINUTES", "15")
	t.Setenv("PAYMENT_FAKE_CHECKOUT_BASE_URL", "http://localhost:3000/payments/fake")
	t.Setenv("PAYMENT_FAKE_WEBHOOK_SECRET", "test-payment-webhook-secret-at-least-32-bytes")
}
