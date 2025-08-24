# URL Shortener Service

A comprehensive URL shortener service built with Node.js, Express, and SQLite. Features Base62 encoding, custom aliases, rate limiting, and detailed analytics.

## Features

- **Base62 Encoding**: Generate short URLs using Base62 encoding for compact, URL-friendly identifiers
- **Custom Aliases**: Support for custom short URLs with validation
- **Rate Limiting**: Built-in rate limiting to prevent abuse (100 requests per 15 minutes per IP)
- **Analytics**: Track clicks, unique visitors, and referral data
- **SQLite Database**: Lightweight, file-based database for easy deployment
- **RESTful API**: Clean API endpoints for integration
- **Web Interface**: User-friendly web interface for URL shortening
- **Security**: Helmet.js for security headers and input validation

## Installation

1. Clone or download the project files
2. Navigate to the project directory:
   ```bash
   cd url-shortener
   ```

3. Install dependencies:
   ```bash
   npm install
   ```

## Usage

### Starting the Server

For development with auto-restart:
```bash
npm run dev
```

For production:
```bash
npm start
```

The server will start on `http://localhost:3000`

### API Endpoints

#### Shorten a URL
**POST** `/api/shorten`
```json
{
  "url": "https://example.com/very-long-url",
  "customAlias": "optional-custom-alias"
}
```

Response:
```json
{
  "originalUrl": "https://example.com/very-long-url",
  "shortUrl": "http://localhost:3000/abc123",
  "shortId": "abc123",
  "customAlias": "optional-custom-alias"
}
```

#### Redirect to Original URL
**GET** `/:shortId`
Redirects to the original URL and tracks analytics.

#### Get Analytics
**GET** `/api/analytics/:shortId`
Returns analytics data for a specific short URL.

#### Get Global Statistics
**GET** `/api/stats`
Returns overall service statistics.

#### Health Check
**GET** `/api/health`
Returns service status.

### Web Interface

Access the web interface at `http://localhost:3000` to:
- Shorten URLs with a user-friendly form
- View service statistics
- Copy shortened URLs to clipboard
- Access analytics for shortened URLs

## Database Schema

### URLs Table
- `id`: Primary key
- `original_url`: The original long URL
- `short_id`: The generated or custom short identifier
- `custom_alias`: Optional custom alias
- `created_at`: Creation timestamp
- `clicks`: Total click count

### Analytics Table
- `id`: Primary key
- `short_id`: Reference to the shortened URL
- `ip_address`: Visitor IP address
- `user_agent`: Browser user agent
- `referrer`: HTTP referrer
- `timestamp`: Visit timestamp

## Base62 Encoding

The service uses Base62 encoding (0-9, a-z, A-Z) to generate short URLs. This provides:
- 62^6 = ~56.8 billion possible combinations
- URL-safe characters
- Compact representation

## Rate Limiting

The service implements rate limiting with the following configuration:
- Window: 15 minutes
- Maximum requests: 100 per IP address
- Custom error messages

## Custom Aliases

Custom aliases must meet the following criteria:
- 3-20 characters in length
- Only letters, numbers, underscores, and hyphens
- Unique across all URLs

## Error Handling

The service provides meaningful error messages for:
- Invalid URLs
- Duplicate custom aliases
- Rate limit exceeded
- Database errors

## Deployment

### Local Deployment
1. Install Node.js and npm
2. Clone the repository
3. Run `npm install`
4. Run `npm start`

### Docker Deployment (Optional)
Create a `Dockerfile`:
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

### Environment Variables
- `PORT`: Server port (default: 3000)

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - feel free to use this project for personal or commercial purposes.

## Support

For issues and questions, please check the documentation or create an issue in the repository.
