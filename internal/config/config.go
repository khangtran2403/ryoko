package config

import (
	"fmt"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/joho/godotenv"
)

type Config struct {
	Database DatabaseConfig
	API      struct {
		Port int
	}
	CORS struct {
		FrontendOrigin string
	}
	SMTP struct {
		Host       string
		Port       int
		Username   string
		Password   string
		From       string
		RequireTLS bool
		Timeout    time.Duration
	}
	GoogleOAuth struct {
		ClientID     string
		ClientSecret string
		RedirectURL  string
	}
	OAuth struct {
		CookieSecret       string
		CookieSecure       bool
		FlowTTL            time.Duration
		SuccessRedirectURL string
		LoginCodeTTL       time.Duration
		CleanupInterval    time.Duration
	}
	JWT struct {
		Secret              string
		AccessTTL           time.Duration
		RefreshTTL          time.Duration
		CleanupInterval     time.Duration
		RefreshCookieSecure bool
	}
	PasswordReset struct {
		Pepper          string
		OTPTTL          time.Duration
		TokenTTL        time.Duration
		RequestCooldown time.Duration
		CleanupInterval time.Duration
	}
	Auth          AuthConfig
	Payment       PaymentConfig
	EmailOutbox   EmailOutboxConfig
	EncryptionKey string
	Environment   string
}

type AuthConfig struct {
	LoginRateLimitRequests int
}

type DatabaseConfig struct {
	URL               string
	MaxConns          int32
	MinConns          int32
	MaxConnLifetime   time.Duration
	MaxConnIdleTime   time.Duration
	HealthCheckPeriod time.Duration
}

type PaymentConfig struct {
	Provider                 string
	PendingTTL               time.Duration
	ExpirationInterval       time.Duration
	ExpirationBatchSize      int32
	RefundInterval           time.Duration
	RefundLeaseDuration      time.Duration
	RefundRunTimeout         time.Duration
	RefundBatchSize          int32
	RefundBaseRetryDelay     time.Duration
	ReconciliationInterval   time.Duration
	ReconciliationStaleAfter time.Duration
	ReconciliationBatchSize  int32
	FakeCheckoutBaseURL      string
	FakeWebhookSecret        string
	StripeSecretKey          string
	StripeWebhookSecret      string
}

type EmailOutboxConfig struct {
	Interval        time.Duration
	LeaseDuration   time.Duration
	RunTimeout      time.Duration
	BatchSize       int32
	MaxAttempts     int32
	BaseRetryDelay  time.Duration
	Retention       time.Duration
	CleanupInterval time.Duration
	CleanupTimeout  time.Duration
}

var cfg *Config

func Load() (*Config, error) {
	if err := godotenv.Load(); err != nil {
		if _, statErr := os.Stat(".env"); statErr == nil {
			return nil, fmt.Errorf("found .env but failed to load it: %w", err)
		}
	}

	port, err := getEnvInt("API_PORT", 8080)
	if err != nil {
		return nil, fmt.Errorf("invalid API_PORT: %w", err)
	}
	maxConns, err := getEnvInt("DB_MAX_CONNS", 20)
	if err != nil || maxConns < 1 || maxConns > 1000 {
		return nil, fmt.Errorf("invalid DB_MAX_CONNS: must be an integer from 1 to 1000")
	}
	minConns, err := getEnvInt("DB_MIN_CONNS", 2)
	if err != nil || minConns < 0 || minConns > maxConns {
		return nil, fmt.Errorf("invalid DB_MIN_CONNS: must be an integer from 0 to DB_MAX_CONNS")
	}
	maxConnLifetime, err := getEnvDuration("DB_MAX_CONN_LIFETIME_MINUTES", 60, "m")
	if err != nil {
		return nil, fmt.Errorf("invalid DB_MAX_CONN_LIFETIME_MINUTES: %w", err)
	}
	maxConnIdleTime, err := getEnvDuration("DB_MAX_CONN_IDLE_TIME_MINUTES", 30, "m")
	if err != nil {
		return nil, fmt.Errorf("invalid DB_MAX_CONN_IDLE_TIME_MINUTES: %w", err)
	}
	healthCheckPeriod, err := getEnvDuration("DB_HEALTH_CHECK_PERIOD_SECONDS", 60, "s")
	if err != nil {
		return nil, fmt.Errorf("invalid DB_HEALTH_CHECK_PERIOD_SECONDS: %w", err)
	}
	jwtSecret := getEnv("JWT_SECRET", "")
	if len([]byte(jwtSecret)) < 32 {
		return nil, fmt.Errorf("JWT_SECRET must contain at least 32 bytes")
	}
	accessTTL, err := getEnvDuration("ACCESS_TOKEN_TTL_MINUTES", 15, "m")
	if err != nil {
		return nil, fmt.Errorf("invalid ACCESS_TOKEN_TTL_MINUTES: %w", err)
	}
	refreshTTL, err := getEnvDuration("REFRESH_TOKEN_TTL_HOURS", 720, "h")
	if err != nil {
		return nil, fmt.Errorf("invalid REFRESH_TOKEN_TTL_HOURS: %w", err)
	}
	cleanupInterval, err := getEnvDuration("REFRESH_TOKEN_CLEANUP_INTERVAL_HOURS", 24, "h")
	if err != nil {
		return nil, fmt.Errorf("invalid REFRESH_TOKEN_CLEANUP_INTERVAL_HOURS: %w", err)
	}
	refreshCookieSecure, err := getEnvBool("REFRESH_COOKIE_SECURE", true)
	if err != nil {
		return nil, fmt.Errorf("invalid REFRESH_COOKIE_SECURE: %w", err)
	}
	passwordResetPepper := getEnv("PASSWORD_RESET_PEPPER", "")
	if len([]byte(passwordResetPepper)) < 32 {
		return nil, fmt.Errorf("PASSWORD_RESET_PEPPER must contain at least 32 bytes")
	}
	passwordResetOTPTTL, err := getEnvDuration("PASSWORD_RESET_OTP_TTL_MINUTES", 10, "m")
	if err != nil {
		return nil, fmt.Errorf("invalid PASSWORD_RESET_OTP_TTL_MINUTES: %w", err)
	}
	passwordResetTokenTTL, err := getEnvDuration("PASSWORD_RESET_TOKEN_TTL_MINUTES", 15, "m")
	if err != nil {
		return nil, fmt.Errorf("invalid PASSWORD_RESET_TOKEN_TTL_MINUTES: %w", err)
	}
	passwordResetRequestCooldown, err := getEnvDuration("PASSWORD_RESET_REQUEST_COOLDOWN_SECONDS", 60, "s")
	if err != nil {
		return nil, fmt.Errorf("invalid PASSWORD_RESET_REQUEST_COOLDOWN_SECONDS: %w", err)
	}
	passwordResetCleanupInterval, err := getEnvDuration("PASSWORD_RESET_CLEANUP_INTERVAL_HOURS", 24, "h")
	if err != nil {
		return nil, fmt.Errorf("invalid PASSWORD_RESET_CLEANUP_INTERVAL_HOURS: %w", err)
	}
	smtpHost := strings.TrimSpace(getEnv("SMTP_HOST", ""))
	if smtpHost == "" {
		return nil, fmt.Errorf("SMTP_HOST is required")
	}
	smtpPort, err := getEnvInt("SMTP_PORT", 587)
	if err != nil || smtpPort < 1 || smtpPort > 65535 {
		return nil, fmt.Errorf("invalid SMTP_PORT: must be an integer from 1 to 65535")
	}
	smtpUsername := getEnv("SMTP_USERNAME", "")
	smtpPassword := getEnv("SMTP_PASSWORD", "")
	if (smtpUsername == "") != (smtpPassword == "") {
		return nil, fmt.Errorf("SMTP_USERNAME and SMTP_PASSWORD must either both be set or both be empty")
	}
	smtpFrom := strings.TrimSpace(getEnv("SMTP_FROM", ""))
	if smtpFrom == "" {
		return nil, fmt.Errorf("SMTP_FROM is required")
	}
	smtpRequireTLS, err := getEnvBool("SMTP_REQUIRE_TLS", true)
	if err != nil {
		return nil, fmt.Errorf("invalid SMTP_REQUIRE_TLS: %w", err)
	}
	smtpTimeout, err := getEnvDuration("SMTP_TIMEOUT_SECONDS", 10, "s")
	if err != nil {
		return nil, fmt.Errorf("invalid SMTP_TIMEOUT_SECONDS: %w", err)
	}
	emailOutboxInterval, err := getEnvDuration("EMAIL_OUTBOX_INTERVAL_SECONDS", 10, "s")
	if err != nil {
		return nil, fmt.Errorf("invalid EMAIL_OUTBOX_INTERVAL_SECONDS: %w", err)
	}
	emailOutboxLease, err := getEnvDuration("EMAIL_OUTBOX_LEASE_SECONDS", 300, "s")
	if err != nil {
		return nil, fmt.Errorf("invalid EMAIL_OUTBOX_LEASE_SECONDS: %w", err)
	}
	emailOutboxRunTimeout, err := getEnvDuration("EMAIL_OUTBOX_RUN_TIMEOUT_SECONDS", 240, "s")
	if err != nil {
		return nil, fmt.Errorf("invalid EMAIL_OUTBOX_RUN_TIMEOUT_SECONDS: %w", err)
	}
	if emailOutboxRunTimeout >= emailOutboxLease {
		return nil, fmt.Errorf("EMAIL_OUTBOX_RUN_TIMEOUT_SECONDS must be shorter than EMAIL_OUTBOX_LEASE_SECONDS")
	}
	emailOutboxBatchSize, err := getEnvInt("EMAIL_OUTBOX_BATCH_SIZE", 20)
	if err != nil || emailOutboxBatchSize < 1 || emailOutboxBatchSize > 1000 {
		return nil, fmt.Errorf("invalid EMAIL_OUTBOX_BATCH_SIZE: must be an integer from 1 to 1000")
	}
	emailOutboxMaxAttempts, err := getEnvInt("EMAIL_OUTBOX_MAX_ATTEMPTS", 5)
	if err != nil || emailOutboxMaxAttempts < 1 || emailOutboxMaxAttempts > 100 {
		return nil, fmt.Errorf("invalid EMAIL_OUTBOX_MAX_ATTEMPTS: must be an integer from 1 to 100")
	}
	emailOutboxBaseRetryDelay, err := getEnvDuration("EMAIL_OUTBOX_BASE_RETRY_SECONDS", 60, "s")
	if err != nil {
		return nil, fmt.Errorf("invalid EMAIL_OUTBOX_BASE_RETRY_SECONDS: %w", err)
	}
	if emailOutboxBaseRetryDelay > 24*time.Hour {
		return nil, fmt.Errorf("EMAIL_OUTBOX_BASE_RETRY_SECONDS must not exceed 86400 seconds")
	}
	emailOutboxRetentionDays, err := getEnvInt("EMAIL_OUTBOX_RETENTION_DAYS", 30)
	if err != nil || emailOutboxRetentionDays < 1 || emailOutboxRetentionDays > 3650 {
		return nil, fmt.Errorf("invalid EMAIL_OUTBOX_RETENTION_DAYS: must be an integer from 1 to 3650")
	}
	emailOutboxRetention := time.Duration(emailOutboxRetentionDays) * 24 * time.Hour
	emailOutboxCleanupInterval, err := getEnvDuration("EMAIL_OUTBOX_CLEANUP_INTERVAL_HOURS", 24, "h")
	if err != nil {
		return nil, fmt.Errorf("invalid EMAIL_OUTBOX_CLEANUP_INTERVAL_HOURS: %w", err)
	}
	emailOutboxCleanupTimeout, err := getEnvDuration("EMAIL_OUTBOX_CLEANUP_TIMEOUT_SECONDS", 30, "s")
	if err != nil {
		return nil, fmt.Errorf("invalid EMAIL_OUTBOX_CLEANUP_TIMEOUT_SECONDS: %w", err)
	}
	googleClientID := strings.TrimSpace(getEnv("GOOGLE_CLIENT_ID", ""))
	if googleClientID == "" {
		return nil, fmt.Errorf("GOOGLE_CLIENT_ID is required")
	}
	googleClientSecret := getEnv("GOOGLE_CLIENT_SECRET", "")
	if googleClientSecret == "" {
		return nil, fmt.Errorf("GOOGLE_CLIENT_SECRET is required")
	}
	googleRedirectURL := strings.TrimSpace(getEnv("GOOGLE_OAUTH_REDIRECT_URL", ""))
	parsedGoogleRedirectURL, err := url.Parse(googleRedirectURL)
	if err != nil || parsedGoogleRedirectURL.Scheme == "" || parsedGoogleRedirectURL.Host == "" {
		return nil, fmt.Errorf("GOOGLE_OAUTH_REDIRECT_URL must be an absolute URL")
	}
	if parsedGoogleRedirectURL.Scheme != "http" && parsedGoogleRedirectURL.Scheme != "https" {
		return nil, fmt.Errorf("GOOGLE_OAUTH_REDIRECT_URL must use http or https")
	}
	oauthCookieSecret := getEnv("OAUTH_COOKIE_SECRET", "")
	if len([]byte(oauthCookieSecret)) < 32 {
		return nil, fmt.Errorf("OAUTH_COOKIE_SECRET must contain at least 32 bytes")
	}
	oauthCookieSecure, err := getEnvBool("OAUTH_COOKIE_SECURE", true)
	if err != nil {
		return nil, fmt.Errorf("invalid OAUTH_COOKIE_SECURE: %w", err)
	}
	oauthFlowTTL, err := getEnvDuration("OAUTH_FLOW_TTL_MINUTES", 10, "m")
	if err != nil {
		return nil, fmt.Errorf("invalid OAUTH_FLOW_TTL_MINUTES: %w", err)
	}
	oauthSuccessRedirectURL := strings.TrimSpace(getEnv("OAUTH_SUCCESS_REDIRECT_URL", ""))
	parsedOAuthSuccessRedirectURL, err := url.Parse(oauthSuccessRedirectURL)
	if err != nil || parsedOAuthSuccessRedirectURL.Scheme == "" || parsedOAuthSuccessRedirectURL.Host == "" {
		return nil, fmt.Errorf("OAUTH_SUCCESS_REDIRECT_URL must be an absolute URL")
	}
	if parsedOAuthSuccessRedirectURL.Scheme != "http" && parsedOAuthSuccessRedirectURL.Scheme != "https" {
		return nil, fmt.Errorf("OAUTH_SUCCESS_REDIRECT_URL must use http or https")
	}
	oauthLoginCodeTTL, err := getEnvDuration("OAUTH_LOGIN_CODE_TTL_SECONDS", 120, "s")
	if err != nil {
		return nil, fmt.Errorf("invalid OAUTH_LOGIN_CODE_TTL_SECONDS: %w", err)
	}
	oauthCleanupInterval, err := getEnvDuration("OAUTH_CLEANUP_INTERVAL_MINUTES", 30, "m")
	if err != nil {
		return nil, fmt.Errorf("invalid OAUTH_CLEANUP_INTERVAL_MINUTES: %w", err)
	}
	environment := strings.ToLower(strings.TrimSpace(getEnv("ENV", "development")))
	if environment == "" {
		return nil, fmt.Errorf("ENV must not be empty")
	}
	authLoginRateLimitRequests, err := getEnvInt("AUTH_LOGIN_RATE_LIMIT_REQUESTS", 5)
	if err != nil || authLoginRateLimitRequests < 1 || authLoginRateLimitRequests > 1000 {
		return nil, fmt.Errorf("invalid AUTH_LOGIN_RATE_LIMIT_REQUESTS: must be an integer from 1 to 1000")
	}
	paymentProvider := strings.ToLower(strings.TrimSpace(getEnv("PAYMENT_PROVIDER", "")))
	if paymentProvider == "" {
		return nil, fmt.Errorf("PAYMENT_PROVIDER is required")
	}
	if environment == "production" && paymentProvider == "fake" {
		return nil, fmt.Errorf("PAYMENT_PROVIDER=fake is not allowed when ENV=production")
	}
	paymentPendingTTL, err := getEnvDuration("PAYMENT_PENDING_TTL_MINUTES", 15, "m")
	if err != nil {
		return nil, fmt.Errorf("invalid PAYMENT_PENDING_TTL_MINUTES: %w", err)
	}
	paymentExpirationInterval, err := getEnvDuration("PAYMENT_EXPIRATION_INTERVAL_SECONDS", 30, "s")
	if err != nil {
		return nil, fmt.Errorf("invalid PAYMENT_EXPIRATION_INTERVAL_SECONDS: %w", err)
	}
	paymentExpirationBatchSize, err := getEnvInt("PAYMENT_EXPIRATION_BATCH_SIZE", 100)
	if err != nil || paymentExpirationBatchSize < 1 || paymentExpirationBatchSize > 1000 {
		return nil, fmt.Errorf("invalid PAYMENT_EXPIRATION_BATCH_SIZE: must be an integer from 1 to 1000")
	}
	paymentRefundInterval, err := getEnvDuration("PAYMENT_REFUND_INTERVAL_SECONDS", 30, "s")
	if err != nil {
		return nil, fmt.Errorf("invalid PAYMENT_REFUND_INTERVAL_SECONDS: %w", err)
	}
	paymentRefundLeaseDuration, err := getEnvDuration("PAYMENT_REFUND_LEASE_SECONDS", 300, "s")
	if err != nil {
		return nil, fmt.Errorf("invalid PAYMENT_REFUND_LEASE_SECONDS: %w", err)
	}
	paymentRefundRunTimeout, err := getEnvDuration("PAYMENT_REFUND_RUN_TIMEOUT_SECONDS", 240, "s")
	if err != nil {
		return nil, fmt.Errorf("invalid PAYMENT_REFUND_RUN_TIMEOUT_SECONDS: %w", err)
	}
	if paymentRefundRunTimeout >= paymentRefundLeaseDuration {
		return nil, fmt.Errorf("PAYMENT_REFUND_RUN_TIMEOUT_SECONDS must be shorter than PAYMENT_REFUND_LEASE_SECONDS")
	}
	paymentRefundBatchSize, err := getEnvInt("PAYMENT_REFUND_BATCH_SIZE", 100)
	if err != nil || paymentRefundBatchSize < 1 || paymentRefundBatchSize > 1000 {
		return nil, fmt.Errorf("invalid PAYMENT_REFUND_BATCH_SIZE: must be an integer from 1 to 1000")
	}
	paymentRefundBaseRetryDelay, err := getEnvDuration("PAYMENT_REFUND_BASE_RETRY_SECONDS", 60, "s")
	if err != nil {
		return nil, fmt.Errorf("invalid PAYMENT_REFUND_BASE_RETRY_SECONDS: %w", err)
	}
	if paymentRefundBaseRetryDelay > 24*time.Hour {
		return nil, fmt.Errorf("PAYMENT_REFUND_BASE_RETRY_SECONDS must not exceed 86400 seconds")
	}
	paymentReconciliationInterval, err := getEnvDuration(
		"PAYMENT_RECONCILIATION_INTERVAL_SECONDS",
		60,
		"s",
	)
	if err != nil {
		return nil, fmt.Errorf("invalid PAYMENT_RECONCILIATION_INTERVAL_SECONDS: %w", err)
	}
	paymentReconciliationStaleAfter, err := getEnvDuration(
		"PAYMENT_RECONCILIATION_STALE_AFTER_SECONDS",
		60,
		"s",
	)
	if err != nil {
		return nil, fmt.Errorf("invalid PAYMENT_RECONCILIATION_STALE_AFTER_SECONDS: %w", err)
	}
	paymentReconciliationBatchSize, err := getEnvInt("PAYMENT_RECONCILIATION_BATCH_SIZE", 100)
	if err != nil || paymentReconciliationBatchSize < 1 || paymentReconciliationBatchSize > 1000 {
		return nil, fmt.Errorf("invalid PAYMENT_RECONCILIATION_BATCH_SIZE: must be an integer from 1 to 1000")
	}
	paymentFakeCheckoutBaseURL := strings.TrimSpace(getEnv(
		"PAYMENT_FAKE_CHECKOUT_BASE_URL",
		"http://localhost:3000/payments/fake",
	))
	paymentFakeWebhookSecret := getEnv("PAYMENT_FAKE_WEBHOOK_SECRET", "")
	if paymentProvider == "fake" {
		parsedPaymentCheckoutURL, err := url.Parse(paymentFakeCheckoutBaseURL)
		if err != nil || parsedPaymentCheckoutURL.Scheme == "" || parsedPaymentCheckoutURL.Host == "" {
			return nil, fmt.Errorf("PAYMENT_FAKE_CHECKOUT_BASE_URL must be an absolute URL")
		}
		if parsedPaymentCheckoutURL.Scheme != "http" && parsedPaymentCheckoutURL.Scheme != "https" {
			return nil, fmt.Errorf("PAYMENT_FAKE_CHECKOUT_BASE_URL must use http or https")
		}
		if parsedPaymentCheckoutURL.User != nil || parsedPaymentCheckoutURL.Fragment != "" {
			return nil, fmt.Errorf("PAYMENT_FAKE_CHECKOUT_BASE_URL must not contain credentials or a fragment")
		}
		if len([]byte(paymentFakeWebhookSecret)) < 32 {
			return nil, fmt.Errorf("PAYMENT_FAKE_WEBHOOK_SECRET must contain at least 32 bytes")
		}
	}
	paymentStripeSecretKey := strings.TrimSpace(getEnv("STRIPE_SECRET_KEY", ""))
	paymentStripeWebhookSecret := strings.TrimSpace(getEnv("STRIPE_WEBHOOK_SECRET", ""))
	if paymentProvider == "stripe" {
		if paymentStripeSecretKey == "" {
			return nil, fmt.Errorf("STRIPE_SECRET_KEY is required when PAYMENT_PROVIDER=stripe")
		}
		if paymentStripeWebhookSecret == "" {
			return nil, fmt.Errorf("STRIPE_WEBHOOK_SECRET is required when PAYMENT_PROVIDER=stripe")
		}
	}
	frontendOrigin := strings.TrimSpace(getEnv("FRONTEND_ORIGIN", ""))
	parsedFrontendOrigin, err := url.Parse(frontendOrigin)
	if err != nil || parsedFrontendOrigin.Scheme == "" || parsedFrontendOrigin.Host == "" {
		return nil, fmt.Errorf("FRONTEND_ORIGIN must be an absolute origin")
	}
	if parsedFrontendOrigin.Scheme != "http" && parsedFrontendOrigin.Scheme != "https" {
		return nil, fmt.Errorf("FRONTEND_ORIGIN must use http or https")
	}
	if parsedFrontendOrigin.User != nil ||
		(parsedFrontendOrigin.Path != "" && parsedFrontendOrigin.Path != "/") ||
		parsedFrontendOrigin.RawQuery != "" || parsedFrontendOrigin.Fragment != "" {
		return nil, fmt.Errorf("FRONTEND_ORIGIN must not contain credentials, a path, query, or fragment")
	}
	frontendOrigin = strings.ToLower(parsedFrontendOrigin.Scheme) + "://" + strings.ToLower(parsedFrontendOrigin.Host)

	cfg = &Config{
		Database: DatabaseConfig{
			URL:               getEnv("DATABASE_URL", ""),
			MaxConns:          int32(maxConns),
			MinConns:          int32(minConns),
			MaxConnLifetime:   maxConnLifetime,
			MaxConnIdleTime:   maxConnIdleTime,
			HealthCheckPeriod: healthCheckPeriod,
		},
		API: struct {
			Port int
		}{
			Port: port,
		},
		CORS: struct {
			FrontendOrigin string
		}{
			FrontendOrigin: frontendOrigin,
		},
		JWT: struct {
			Secret              string
			AccessTTL           time.Duration
			RefreshTTL          time.Duration
			CleanupInterval     time.Duration
			RefreshCookieSecure bool
		}{
			Secret:              jwtSecret,
			AccessTTL:           accessTTL,
			RefreshTTL:          refreshTTL,
			CleanupInterval:     cleanupInterval,
			RefreshCookieSecure: refreshCookieSecure,
		},
		PasswordReset: struct {
			Pepper          string
			OTPTTL          time.Duration
			TokenTTL        time.Duration
			RequestCooldown time.Duration
			CleanupInterval time.Duration
		}{
			Pepper:          passwordResetPepper,
			OTPTTL:          passwordResetOTPTTL,
			TokenTTL:        passwordResetTokenTTL,
			RequestCooldown: passwordResetRequestCooldown,
			CleanupInterval: passwordResetCleanupInterval,
		},
		SMTP: struct {
			Host       string
			Port       int
			Username   string
			Password   string
			From       string
			RequireTLS bool
			Timeout    time.Duration
		}{
			Host:       smtpHost,
			Port:       smtpPort,
			Username:   smtpUsername,
			Password:   smtpPassword,
			From:       smtpFrom,
			RequireTLS: smtpRequireTLS,
			Timeout:    smtpTimeout,
		},
		GoogleOAuth: struct {
			ClientID     string
			ClientSecret string
			RedirectURL  string
		}{
			ClientID:     googleClientID,
			ClientSecret: googleClientSecret,
			RedirectURL:  googleRedirectURL,
		},
		OAuth: struct {
			CookieSecret       string
			CookieSecure       bool
			FlowTTL            time.Duration
			SuccessRedirectURL string
			LoginCodeTTL       time.Duration
			CleanupInterval    time.Duration
		}{
			CookieSecret:       oauthCookieSecret,
			CookieSecure:       oauthCookieSecure,
			FlowTTL:            oauthFlowTTL,
			SuccessRedirectURL: oauthSuccessRedirectURL,
			LoginCodeTTL:       oauthLoginCodeTTL,
			CleanupInterval:    oauthCleanupInterval,
		},
		Auth: AuthConfig{
			LoginRateLimitRequests: authLoginRateLimitRequests,
		},
		Payment: PaymentConfig{
			Provider:                 paymentProvider,
			PendingTTL:               paymentPendingTTL,
			ExpirationInterval:       paymentExpirationInterval,
			ExpirationBatchSize:      int32(paymentExpirationBatchSize),
			RefundInterval:           paymentRefundInterval,
			RefundLeaseDuration:      paymentRefundLeaseDuration,
			RefundRunTimeout:         paymentRefundRunTimeout,
			RefundBatchSize:          int32(paymentRefundBatchSize),
			RefundBaseRetryDelay:     paymentRefundBaseRetryDelay,
			ReconciliationInterval:   paymentReconciliationInterval,
			ReconciliationStaleAfter: paymentReconciliationStaleAfter,
			ReconciliationBatchSize:  int32(paymentReconciliationBatchSize),
			FakeCheckoutBaseURL:      paymentFakeCheckoutBaseURL,
			FakeWebhookSecret:        paymentFakeWebhookSecret,
			StripeSecretKey:          paymentStripeSecretKey,
			StripeWebhookSecret:      paymentStripeWebhookSecret,
		},
		EmailOutbox: EmailOutboxConfig{
			Interval:        emailOutboxInterval,
			LeaseDuration:   emailOutboxLease,
			RunTimeout:      emailOutboxRunTimeout,
			BatchSize:       int32(emailOutboxBatchSize),
			MaxAttempts:     int32(emailOutboxMaxAttempts),
			BaseRetryDelay:  emailOutboxBaseRetryDelay,
			Retention:       emailOutboxRetention,
			CleanupInterval: emailOutboxCleanupInterval,
			CleanupTimeout:  emailOutboxCleanupTimeout,
		},
		Environment: environment,
	}

	return cfg, nil
}

func Get() *Config {
	return cfg
}

func getEnv(key, defaultVal string) string {
	if value, exists := os.LookupEnv(key); exists {
		return value
	}
	return defaultVal
}

func getEnvInt(key string, defaultVal int) (int, error) {
	val := getEnv(key, "")
	if val == "" {
		return defaultVal, nil
	}
	intVal, err := strconv.Atoi(val)
	if err != nil {
		return 0, fmt.Errorf("%s=%q is not a valid integer", key, val)
	}
	return intVal, nil
}

func getEnvDuration(key string, defaultValue int, unit string) (time.Duration, error) {
	raw := getEnv(key, strconv.Itoa(defaultValue))
	duration, err := time.ParseDuration(raw + unit)
	if err != nil {
		return 0, fmt.Errorf("%s=%q is not a valid duration: %w", key, raw, err)
	}
	if duration <= 0 {
		return 0, fmt.Errorf("%s must be positive", key)
	}
	return duration, nil
}

func getEnvBool(key string, defaultValue bool) (bool, error) {
	raw := getEnv(key, strconv.FormatBool(defaultValue))
	value, err := strconv.ParseBool(raw)
	if err != nil {
		return false, fmt.Errorf("%s=%q is not a valid boolean", key, raw)
	}
	return value, nil
}
