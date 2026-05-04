# upload.ps1
$filePath = "C:\Users\LENOVO\Desktop\Coffee\YOLO model\leaf.jpg"
$server = "http://localhost:4000/upload"   # change if needed

Add-Type -AssemblyName System.Net.Http
$handler = New-Object System.Net.Http.HttpClientHandler
$client = New-Object System.Net.Http.HttpClient($handler)

$multipart = New-Object System.Net.Http.MultipartFormDataContent

$fileStream = [System.IO.File]::OpenRead($filePath)
$fileName = [System.IO.Path]::GetFileName($filePath)
$fileContent = New-Object System.Net.Http.StreamContent($fileStream)
$fileContent.Headers.ContentType = [System.Net.Http.Headers.MediaTypeHeaderValue]::Parse("image/jpeg")

$multipart.Add($fileContent, "file", $fileName)

$response = $client.PostAsync($server, $multipart).Result
$body = $response.Content.ReadAsStringAsync().Result

Write-Host "Status:" $response.StatusCode
Write-Host "Body:" $body

# cleanup
$fileStream.Close()
$client.Dispose()
