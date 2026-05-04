# upload_safe.ps1
param(
  [string]$filePath = "C:\Users\LENOVO\Desktop\Coffee\YOLO model\leaf.jpg",
  [string]$server = "http://localhost:4000/upload"
)

if (-not (Test-Path $filePath)) { Write-Host "File not found:" $filePath; exit 1 }

Add-Type -AssemblyName System.Net.Http
$client = New-Object System.Net.Http.HttpClient
$multipart = New-Object System.Net.Http.MultipartFormDataContent

$fileStream = [System.IO.File]::OpenRead($filePath)
$fileName = [System.IO.Path]::GetFileName($filePath)
$fileContent = New-Object System.Net.Http.StreamContent($fileStream)
$fileContent.Headers.ContentType = [System.Net.Http.Headers.MediaTypeHeaderValue]::Parse("image/jpeg")
$multipart.Add($fileContent, "file", $fileName)

try {
  Write-Host "Uploading $fileName to $server ..."
  $response = $client.PostAsync($server, $multipart).GetAwaiter().GetResult()
  if ($null -eq $response) { Write-Host "No response from server"; exit 1 }
  Write-Host "Status:" $response.StatusCode.Value__
  $body = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
  Write-Host "Body:" $body
} catch {
  Write-Host "Upload failed:" $_.Exception.Message
} finally {
  if ($fileStream) { $fileStream.Close() }
  $client.Dispose()
}
