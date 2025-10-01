# Video Streaming Server

A secure Express.js video streaming server with basic authentication and range request support.

## Features

- 🔐 Basic HTTP authentication
- 📹 Support for .mp4, .avi, .mkv, .mov video files
- 🔍 Search and filter capabilities
- 📡 HTTP Range request support for efficient streaming
- 🛡️ Security measures (path traversal prevention, file type validation)
- 🪟 Windows 11 compatible

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment:**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` file with your settings.

3. **Create video directory:**
   ```bash
   mkdir D:/videos  # or your preferred path
   ```

4. **Start the server:**
   ```bash
   npm start
   ```

## API Endpoints

### Authentication
All endpoints require Basic HTTP authentication using credentials from your `.env` file.

### GET /videos
List all video files with optional filtering.

**Query Parameters:**
- `ext` - Filter by file extension (e.g., `?ext=mp4`)
- `search` - Search in filenames (case-insensitive, e.g., `?search=movie`)

**Example:**
```bash
curl -u admin:password "http://localhost:3000/videos?ext=mp4&search=sample"
```

### GET /videos/:filename
Stream a specific video file with range request support.

**Example:**
```bash
curl -u admin:password "http://localhost:3000/videos/sample.mp4"
```

### GET /health
Health check endpoint.

**Example:**
```bash
curl -u admin:password "http://localhost:3000/health"
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `3000` |
| `HOST` | Server host | `localhost` |
| `AUTH_USER` | Basic auth username | Required |
| `AUTH_PASS` | Basic auth password | Required |
| `VIDEO_DIRECTORY` | Path to video files | Required |
| `DEBUG_MODE` | Enable debug logging | `false` |
| `MAX_FILE_SIZE` | Max file size in bytes | `5368709120` (5GB) |
| `ALLOWED_EXTENSIONS` | Comma-separated extensions | `.mp4,.avi,.mkv,.mov` |

## Security Features

- **Path Traversal Protection**: Prevents access to files outside the video directory
- **File Type Validation**: Only allows specified video file extensions
- **Basic Authentication**: Protects all endpoints with username/password
- **Input Sanitization**: Validates and sanitizes all user inputs

## Testing

The server has been tested on Windows 11 with the following scenarios:
- ✅ Video file listing with search and filter
- ✅ Video streaming with range request support
- ✅ Authentication protection
- ✅ Security measures (path traversal, file type validation)
- ✅ Health check endpoint

## License

MIT