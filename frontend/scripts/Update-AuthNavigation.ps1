$ErrorActionPreference = "Stop"

$frontend = Split-Path $PSScriptRoot -Parent

$path = Join-Path $frontend "src/preview/Preview.tsx"

$original = [System.IO.File]::ReadAllText($path)

$content = $original -replace "`r`n", "`n"

function Replace-Required {
    param(
        [string]$Old,
        [string]$New
    )

    $Old = $Old -replace "`r`n", "`n"
    $New = $New -replace "`r`n", "`n"

    if ($script:content.Contains($New)) {
        Write-Host "Change already applied." -ForegroundColor Yellow
        return
    }

    if (-not $script:content.Contains($Old)) {
        Write-Host "`nExpected code:" -ForegroundColor Yellow
        Write-Host $Old

        throw "Expected code was not found. No file was written."
    }

    $script:content = $script:content.Replace($Old, $New)

    Write-Host "Replacement successful." -ForegroundColor Green
}

Replace-Required `
    "import { useAuth } from '@/features/auth/useAuth';" `
    @'
import { useAuth } from '@/features/auth/useAuth';
import { isMockMode } from '@/features/auth/auth-mode';
'@

Replace-Required `
    "const [review, setReview] = useState(false);" `
    @'
const [review, setReview] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
'@

$old = @'
    if (nextPage === 'login') {
      logout();

      setReview(false);

      void navigate(routePaths.login, {
        replace: true,
      });

      return;
    }
'@

$new = @'
    if (nextPage === 'login') {
      if (loggingOut) return;

      setLoggingOut(true);
      setLogoutError('');

      void logout()
        .then(() => {
          setReview(false);
          void navigate(routePaths.login, {
            replace: true,
          });
        })
        .catch(() => {
          setLogoutError(
            'Çıkış yapılamadı. Tekrar deneyin.',
          );
        })
        .finally(() => setLoggingOut(false));

      return;
    }
'@

Replace-Required $old $new

Replace-Required `
    "  const reviewPanel = review && (" `
    "  const reviewPanel = isMockMode && review && ("

Replace-Required `
    @'
    return (
      <PreviewScreen
'@ `
    @'
    if (!isMockMode && ['users', 'settings', 'activity'].includes(routePage)) {
      return (
        <p role="status">
          Bu modülün sunucu entegrasyonu henüz tamamlanmadı.
        </p>
      );
    }

    return (
      <PreviewScreen
'@

Replace-Required `
    @'
      <Routes>
'@ `
    @'
      {logoutError && <p role="alert">{logoutError}</p>}

      <Routes>
'@

Replace-Required `
    @'
                <Button className="login-preview" variant="outline" onClick={() => setReview(true)}>
                  Tasarım önizlemesi
                </Button>
'@ `
    @'
                {isMockMode && (
                  <Button className="login-preview" variant="outline" onClick={() => setReview(true)}>
                    Tasarım önizlemesi
                  </Button>
                )}
'@

Replace-Required `
    @'
                    {scenario === 'success' && <PreviewNotice />}
'@ `
    @'
                    {!isMockMode && (
                      <p role="status">
                        Müşteri ve teklif modülleri şu anda örnek veriler kullanmaktadır.
                      </p>
                    )}

                    {scenario === 'success' && <PreviewNotice />}
'@

[System.IO.File]::WriteAllText(
    $path,
    $content,
    [System.Text.UTF8Encoding]::new($false)
)

Get-Content $path

Write-Host "Authentication navigation updated." `
    -ForegroundColor Green