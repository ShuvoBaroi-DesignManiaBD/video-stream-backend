# Video Streaming Server - Modular Architecture Technical Document

## 1. Architecture Design

```mermaid
graph TD
    A[Client Request] --> B[Express App]
    B --> C[Security Middleware Layer]
    C --> D[Authentication Middleware]
    D --> E[Route Controllers]
    E --> F[Service Layer]
    F --> G[Utility Layer]
    G --> H[File System]

    subgraph "Middleware Layer"
        C1[Security Headers]
        C2[Rate Limiting]
        C3[Request Validation]
        C --> C1
        C --> C2
        C --> C3
    end

    subgraph "Controller Layer"
        E1[Video Controller]
        E2[Stream Controller]
        E3[Health Controller]
        E --> E1
        E --> E2
        E --> E3
    end

    subgraph "Service Layer"
        F1[Video Service]
        F2[Auth Service]
        F3[File Service]
        F --> F1
        F --> F2
        F --> F3
    end

    subgraph "Utility Layer"
        G1[Logger]
        G2[Validator]
        G3[Config Manager]
        G --> G1
        G --> G2
        G --> G3
    end
```

## 2. Technology Description

* **Runtime**: Node.js\@22.0.0

* **Framework**: Express.js\@4.18.2

* **Environment**: dotenv\@16.3.1

* **Architecture Pattern**: Layered Architecture with MVC

* **Module System**: CommonJS with ES6 features

* **Documentation**: JSDoc for comprehensive API documentation

## 3. Route Definitions

| Route                 | Purpose                                  | Controller                   | Middleware                       |
| --------------------- | ---------------------------------------- | ---------------------------- | -------------------------------- |
| GET /                 | Server information and API documentation | HealthController.getInfo     | securityHeaders, rateLimit       |
| GET /videos           | List video files with optional filtering | VideoController.listVideos   | securityHeaders, rateLimit, auth |
| GET /videos/:filename | Stream video file with range support     | StreamController.streamVideo | securityHeaders, rateLimit, auth |
| GET /health           | Health check endpoint                    | HealthController.getHealth   | securityHeaders, rateLimit       |

## 4. Module Structure

### 4.1 Directory Structure

```
src/
├── controllers/
│   ├── VideoController.js
│   ├── StreamController.js
│   └── HealthController.js
├── services/
│   ├── VideoService.js
│   ├── AuthService.js
│   └── FileService.js
├── middleware/
│   ├── auth.js
│   ├── security.js
│   ├── rateLimit.js
│   └── errorHandler.js
├── utils/
│   ├── logger.js
│   ├── validator.js
│   └── constants.js
├── config/
│   └── index.js
└── app.js
```

### 4.2 Module Interfaces

#### Configuration Module

```javascript
// config/index.js
module.exports = {
  server: {
    port: Number,
    host: String,
    environment: String
  },
  auth: {
    username: String,
    password: String
  },
  video: {
    directory: String,
    maxFileSize: Number,
    allowedExtensions: Array
  },
  security: {
    rateLimit: Object,
    debugMode: Boolean
  }
};
```

#### Logger Service

```javascript
// utils/logger.js
class Logger {
  info(message: String): void
  warn(message: String): void
  error(message: String): void
  debug(message: String): void
}
```

#### Video Controller

```javascript
// controllers/VideoController.js
class VideoController {
  static async listVideos(req: Request, res: Response): Promise<void>
  static validateQueryParams(query: Object): Object
  static formatVideoResponse(videos: Array): Object
}
```

#### Stream Controller

```javascript
// controllers/StreamController.js
class StreamController {
  static async streamVideo(req: Request, res: Response): Promise<void>
  static handleRangeRequest(req: Request, fileSize: Number): Object
  static setStreamHeaders(res: Response, options: Object): void
}
```

## 5. Server Architecture Diagram

```mermaid
graph TD
    A[Express Server] --> B[Middleware Stack]
    B --> C[Route Handlers]
    C --> D[Business Logic Services]
    D --> E[Utility Functions]
    E --> F[File System Operations]

    subgraph "Middleware Stack"
        B1[Security Headers]
        B2[Rate Limiting]
        B3[Authentication]
        B4[Request Validation]
        B5[Error Handling]
    end

    subgraph "Controllers"
        C1[Video Controller]
        C2[Stream Controller]
        C3[Health Controller]
    end

    subgraph "Services"
        D1[Video Service]
        D2[Auth Service]
        D3[File Service]
    end

    subgraph "Utilities"
        E1[Logger]
        E2[Validator]
        E3[Config Manager]
        E4[Constants]
    end
```

## 6. Data Model

### 6.1 Data Model Definition

```mermaid
erDiagram
    VIDEO_FILE {
        string filename PK
        string extension
        number size
        date modified
        string streamUrl
        string mimeType
    }
    
    REQUEST_LOG {
        string id PK
        string clientIP
        string method
        string url
        number statusCode
        date timestamp
    }
    
    RATE_LIMIT_ENTRY {
        string clientId PK
        number count
        date resetTime
        string type
    }
```

### 6.2 Configuration Schema

```javascript
// Configuration validation schema
const configSchema = {
  PORT: {
    type: 'number',
    default: 3000,
    required: false
  },
  HOST: {
    type: 'string',
    default: 'localhost',
    required: false
  },
  VIDEO_DIRECTORY: {
    type: 'string',
    required: true,
    validation: 'directoryExists'
  },
  AUTH_USER: {
    type: 'string',
    required: true,
    minLength: 3
  },
  AUTH_PASS: {
    type: 'string',
    required: true,
    minLength: 6
  },
  DEBUG_MODE: {
    type: 'boolean',
    default: false,
    required: false
  },
  MAX_FILE_SIZE: {
    type: 'number',
    default: 2147483648, // 2GB
    required: false
  }
};
```

### 6.3 Module Dependencies

```javascript
// Dependency injection pattern
const dependencies = {
  logger: require('./utils/logger'),
  config: require('./config'),
  validator: require('./utils/validator'),
  videoService: require('./services/VideoService'),
  authService: require('./services/AuthService'),
  fileService: require('./services/FileService')
};

// Controller initialization
const VideoController = require('./controllers/VideoController')(dependencies);
const StreamController = require('./controllers/StreamController')(dependencies);
```

## 7. Implementation Strategy

### 7.1 Migration Plan

1. **Phase 1**: Extract configuration and utilities
2. **Phase 2**: Create service layer for business logic
3. **Phase 3**: Implement controller layer for route handling
4. **Phase 4**: Refactor middleware into separate modules
5. **Phase 5**: Update main application file to use modules
6. **Phase 6**: Add comprehensive testing and documentation

### 7.2 Quality Assurance

* **Code Standards**: ESLint configuration for consistent style

* **Documentation**: JSDoc for all public methods and classes

* **Error Handling**: Centralized error management with proper logging

* **Security**: Input validation and sanitization in dedicated modules

* **Performance**: Optimized file operations and efficient middleware chain

* **Testing**: Unit tests for each module with proper mocking

### 7.3 Backward Compatibility

* All existing API endpoints remain unchanged

* Environment variable names and formats preserved

* Response formats maintain consistency

* Security features and authentication methods unchanged

* Performance characteristics improved or maintained

