export type StackPlaybookId = 'nginx' | 'cloudflare' | 'aws' | 'envoy' | 'haproxy';

export interface StackPlaybook {
  id: StackPlaybookId;
  label: string;
  prerequisite: string;
  summary: string;
  filename: string;
  snippet: string;
  verifyCommand: string;
}

export function detectPrimaryPlaybookId(
  edgeProvider: string | null | undefined,
  serverHeader: string | null | undefined
): StackPlaybookId {
  const edge = (edgeProvider ?? '').toLowerCase();
  const server = (serverHeader ?? '').toLowerCase();

  if (edge.includes('cloudflare') || server.includes('cloudflare')) return 'cloudflare';
  if (edge.includes('aws') || edge.includes('cloudfront') || server.includes('awselb')) return 'aws';
  if (server.includes('envoy') || server.includes('istio')) return 'envoy';
  if (server.includes('haproxy')) return 'haproxy';
  return 'nginx';
}

export function getStackPlaybooks(domain: string): StackPlaybook[] {
  const safeHost = domain.replace(/[^a-zA-Z0-9.-]/g, '') || 'api.example.com';

  return [
    {
      id: 'nginx',
      label: 'Nginx (OpenSSL 3.5+)',
      prerequisite: 'Nginx 1.25+ linked against OpenSSL 3.5.0+',
      summary:
        'Advertises hybrid X25519MLKEM768 with classical X25519 fallback, enables HSTS, and raises header buffers for ~4.8 KB ML-DSA JWTs.',
      filename: '/etc/nginx/conf.d/pqc-tls.conf',
      snippet: `server {
    listen 443 ssl;
    http2 on;
    server_name ${safeHost};

    # Hybrid Post-Quantum TLS 1.3 (requires OpenSSL 3.5+)
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ecdh_curve X25519MLKEM768:X25519:prime256v1;
    ssl_prefer_server_ciphers off;

    # Prevent HTTP 431 errors once ML-DSA-65 JWTs (~4.8 KB) roll out
    large_client_header_buffers 4 16k;

    # Pre-TLS downgrade protection
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
}`,
      verifyCommand: `openssl s_client -connect ${safeHost}:443 -servername ${safeHost} -groups X25519MLKEM768 </dev/null 2>/dev/null | grep -E "Protocol|Negotiated TLS1.3 group"`,
    },
    {
      id: 'cloudflare',
      label: 'Cloudflare Edge + Origin',
      prerequisite: 'Cloudflare Zone (Free / Pro / Business / Enterprise)',
      summary:
        'Cloudflare enables client-to-edge X25519MLKEM768 by default on TLS 1.3; also enforce Full (Strict), HSTS, and verify origin-to-edge TLS 1.3.',
      filename: 'cloudflare-pqc-terraform.tf',
      snippet: `resource "cloudflare_zone_settings_override" "pqc_hardening" {
  zone_id = var.cloudflare_zone_id

  settings {
    ssl             = "strict"   # Require valid origin cert
    tls_1_3         = "on"       # Required for X25519MLKEM768
    min_tls_version = "1.2"
    security_header {
      enabled            = true
      max_age            = 31536000
      include_subdomains = true
      preload            = false
      nosniff            = true
    }
  }
}

# Note: Also enable "Origin Post-Quantum Encryption" in
# Cloudflare Dashboard -> SSL/TLS -> Origin Server when your origin runs OpenSSL 3.5+.`,
      verifyCommand: `openssl s_client -connect ${safeHost}:443 -servername ${safeHost} -groups X25519MLKEM768 </dev/null 2>/dev/null | grep -E "Protocol|Negotiated TLS1.3 group"`,
    },
    {
      id: 'aws',
      label: 'AWS ALB / CloudFront',
      prerequisite: 'AWS Application Load Balancer or CloudFront Distribution',
      summary:
        'Attach an AWS post-quantum TLS 1.3 security policy so ALB/CloudFront negotiates X25519MLKEM768 with modern clients and falls back cleanly for legacy browsers.',
      filename: 'aws-alb-pqc-listener.tf',
      snippet: `resource "aws_lb_listener" "https_pqc" {
  load_balancer_arn = aws_lb.public.arn
  port              = 443
  protocol          = "HTTPS"
  certificate_arn   = aws_acm_certificate.main.arn

  # AWS Post-Quantum TLS 1.3 policy (X25519MLKEM768 + classical fallback)
  ssl_policy = "ELBSecurityPolicy-TLS13-1-2-PQ-2025-09"

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.app.arn
  }
}`,
      verifyCommand: `aws elbv2 describe-ssl-policies --query "SslPolicies[?contains(Name, 'PQ')].Name"`,
    },
    {
      id: 'envoy',
      label: 'Envoy Proxy',
      prerequisite: 'Envoy 1.32+ (BoringSSL with X25519MLKEM768)',
      summary:
        'Configures BoringSSL hybrid X25519MLKEM768 key agreement and raises max request header size to prevent ML-DSA JWT header rejections.',
      filename: 'envoy-pqc-tls.yaml',
      snippet: `transport_socket:
  name: envoy.transport_sockets.tls
  typed_config:
    "@type": type.googleapis.com/envoy.extensions.transport_sockets.tls.v3.DownstreamTlsContext
    common_tls_context:
      tls_params:
        tls_minimum_protocol_version: TLSv1_2
        tls_maximum_protocol_version: TLSv1_3
        ecdh_curves:
          - X25519MLKEM768
          - X25519
          - P-256
# In HttpConnectionManager:
# max_request_headers_kb: 64`,
      verifyCommand: `openssl s_client -connect ${safeHost}:443 -servername ${safeHost} -groups X25519MLKEM768 </dev/null 2>/dev/null | grep -E "Protocol|Negotiated TLS1.3 group"`,
    },
    {
      id: 'haproxy',
      label: 'HAProxy (OpenSSL 3.5+)',
      prerequisite: 'HAProxy 3.0+ built with OpenSSL 3.5.0+',
      summary:
        'Enables hybrid X25519MLKEM768 curves globally, adds HSTS, and raises tune.bufsize to safely carry post-quantum JWT headers.',
      filename: '/etc/haproxy/haproxy.cfg',
      snippet: `global
    ssl-default-bind-options ssl-min-ver TLSv1.2 no-tls-tickets
    ssl-default-bind-curves X25519MLKEM768:X25519:prime256v1
    tune.bufsize 32768

frontend https_in
    bind *:443 ssl crt /etc/haproxy/certs/${safeHost}.pem alpn h2,http/1.1
    http-response set-header Strict-Transport-Security "max-age=31536000; includeSubDomains"`,
      verifyCommand: `haproxy -vv | grep -i "OpenSSL version"`,
    },
  ];
}
