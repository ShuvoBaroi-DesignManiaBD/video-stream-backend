# Video Streaming Server - Technical Architecture Document

## 1. Architecture Design

```mermaid
graph TD
    A[Client Browser/App] --> B[Express.js Server]
    B --> C[Authentication Middleware]
    C --> D[Route Handlers]
    D --> E[File System Operations]
    E --> F[Local Video Directory D:/videos]
    
    subgraph "Server Layer"
        B
        C
        D
    end
    
    subgraph "File System Layer"
        E
        F
    end
    
    subgraph "Security Layer"
        G[Path Validation]
        H[File Type Validation]
        I[Basic Auth]
    end
    
    C --> G
    D --> H
    B --> I
```

## 2. Technology Description

- **Frontend**: None (RESTful API only)
- **Backend**: Node.js@22 + Express.js@4 + dotenv@16
- **File System**: Native Node.js fs and path modules
- **Authentication**: HTTP Basic Authentication
- **Environment**: Windows 11 compatible

## 3. Route Definitions

| Route | Purpose |
|-------|---------|
| GET /videos | Returns JSON list of video files with optional search and filter parameters |
| GET /videos/:filename | Streams individual video file with range request support and proper MIME types |

## 4. API Definitions

### 4.1 Core API

**Video Library Endpoint**
```
GET /videos
```

Query Parameters:
| Param Name | Param Type | isRequired | Description |
|------------|------------|------------|-------------|
| ext | string | false | Filter by file extension (mp4, avi, mkv, mov) |
| search | string | false | Case-insensitive search in filenames |

Response:
| Param Name | Param Type | Description |
|------------|------------|-------------|
| videos | array | Array of video file objects |
| count | number | Total number of videos found |

Example Request:
```
GET /videos?ext=mp4&search=movie
Authorization: Basic dXNlcjpwYXNz
```

Example Response:
```json
{
  "videos": [
    {
      "filename": "movie_trailer.mp4",
      "extension": "mp4",
      "size": 52428800,
      "path": "/videos/movie_trailer.mp4"
    }
  ],
  "count": 1
}
```

**Video Streaming Endpoint**
```
GET /videos/:filename
```

Request Headers:
| Header Name | Header Type | isRequired | Description |
|-------------|-------------|------------|-------------|
| Authorization | string | true | Basic authentication credentials |
| Range | string | false | Byte range for partial content requests |

Response Headers:
| Header Name | Header Type | Description |
|-------------|-------------|-------------|
| Content-Type | string | MIME type based on file extension |
| Content-Length | number | File size or range size |
| Accept-Ranges | string | Indicates range request support |
| Content-Range | string | Byte range information (for partial content) |

Example Request:
```
GET /videos/sample.mp4
Authorization: Basic dXNlcjpwYXNz
Range: bytes=0-1023
```

**Authentication**
```
All endpoints require HTTP Basic Authentication
```

Request Headers:
| Header Name | Header Type | isRequired | Description |
|-------------|-------------|------------|-------------|
| Authorization | string | true | Basic base64(username:password) |

Error Response (401):
```json
{
  "error": "Unauthorized",
  "message": "Invalid credentials",
  "status": 401
}
```

## 5. Server Architecture Diagram

```mermaid
graph TD
    A[HTTP Request] --> B[Express App]
    B --> C[Authentication Middleware]
    C --> D[Route Controller]
    D --> E[Security Validation Layer]
    E --> F[File System Service]
    F --> G[Response Handler]
    
    subgraph "Middleware Stack"
        C
        H[CORS Handler]
        I[Error Handler]
    end
    
    subgraph "Business Logic"
        D
        E
        F
    end
    
    subgraph "File Operations"
        J[Directory Scanner]
        K[File Streamer]
        L[Path Validator]
    end
    
    F --> J
    F --> K
    E --> L
```

## 6. Data Model

### 6.1 Data Model Definition

```mermaid
erDiagram
    VIDEO_FILE {
        string filename PK
        string extension
        number size
        string fullPath
        date lastModified
    }
    
    DIRECTORY {
        string path PK
        array videoFiles
    }
    
    AUTH_CONFIG {
        string username
        string password
        number port
    }
    
    DIRECTORY ||--o{ VIDEO_FILE : contains
```

### 6.2 Environment Configuration

**Environment Variables (.env)**
```bash
# Server Configuration
PORT=3000
NODE_ENV=production

# Authentication
AUTH_USER=admin
AUTH_PASS=secure_password_123

# File System
VIDEO_DIRECTORY=D:/videos

# Security
ENABLE_CORS=false
MAX_FILE_SIZE=5368709120
```

**Supported File Types**
```javascript
const SUPPORTED_EXTENSIONS = ['.mp4', '.avi', '.mkv', '.mov'];
const MIME_TYPES = {
  '.mp4': 'video/mp4',
  '.avi': 'video/x-msvideo',
  '.mkv': 'video/x-matroska',
  '.mov': 'video/quicktime'
};
```

**Security Configuration**
```javascript
// Path validation regex
const SAFE_FILENAME_REGEX = /^[a-zA-Z0-9._-]+$/;

// Directory traversal prevention
const BLOCKED_PATTERNS = ['..', '/', '\\', ':'];

// Authentication configuration
const AUTH_REALM = 'Video Streaming Server';
```