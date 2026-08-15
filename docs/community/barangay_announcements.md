# Barangay Management System — Announcements Module

## Overview
The Announcements module is the official communication channel of the Barangay Management System. It lets authorized barangay personnel publish reliable, structured, targeted information without turning the platform into a generic social-media feed.

## Announcement Content
Examples include barangay events, vaccination schedules, medical missions, waste-collection changes, road closures, water interruptions, meetings, scholarships, relief distribution, disaster preparation, evacuation instructions, public-service schedules, ordinances, and official election notices.

Official announcements must be visually distinguishable from resident-generated content.

## Categories
Categories should be configurable rather than hard-coded. Examples include GENERAL, EVENT, HEALTH, PUBLIC_SAFETY, DISASTER, INFRASTRUCTURE, PUBLIC_SERVICE, EDUCATION, YOUTH, SENIOR_CITIZEN, ELECTION, and URGENT.

## Priority
Announcements can be Critical, High, Normal, or Low. Critical safety information may remain pinned while active. Importance, relevance, affected audience, and recency should matter more than popularity.

## Targeting
Announcements may target the entire barangay, specific puroks/zones, senior citizens, youth, registered program participants, personnel, or other configured groups. Public content may remain viewable by everyone while notifications are sent only to affected audiences.

## Scheduling
Officials can publish immediately, schedule publication, set expiration, pin/unpin, and archive announcements. Expired information should leave the active feed while remaining available in an archive when appropriate.

## Attachments
Announcements may include images, posters, PDFs, maps, registration information, contact information, and relevant resources. Uploads require file-size/type restrictions and security/access controls.

## Notifications
Publishing does not automatically require an intrusive alert. Suggested levels are NO_NOTIFICATION, NORMAL_NOTIFICATION, IMPORTANT_NOTIFICATION, and EMERGENCY_OVERRIDE. Emergency-level delivery must be restricted to authorized personnel and genuine urgent situations.

## Acknowledgement
Important notices may optionally include an `I HAVE READ THIS` acknowledgement so officials can estimate reach. This should not be required for ordinary announcements.

## Lifecycle
```text
DRAFT -> SCHEDULED -> PUBLISHED -> EXPIRED -> ARCHIVED
```

## Suggested Data
```text
Announcement:
id, author_id, category_id, title, content, priority, status,
publish_at, expire_at, is_pinned, notification_level,
created_at, updated_at

AnnouncementAudience:
announcement_id, audience_type, audience_reference_id

AnnouncementAttachment:
id, announcement_id, file_url, file_type, created_at

AnnouncementAcknowledgement:
announcement_id, resident_id, acknowledged_at
```

## Permissions
Residents can view applicable announcements, attachments, archives, and acknowledge important notices. Authorized content managers can create, schedule, target, and publish announcements. Administrators manage categories, permissions, and audit history.

## Audit and Analytics
Publication, edits, audience changes, notification delivery, and archival actions should be logged. Aggregate analytics may include reach, views, delivery rate, acknowledgement rate, and reach by area/group.

## Integration
Emergency Management can publish critical public-safety notices; Community Polls can announce consultations/results; project modules can publish progress updates; Election Information can publish official election schedules; and the Notification system handles targeted delivery.

## Core Principle
Announcements form the barangay's official communication layer. Residents should immediately understand that this content comes from an authorized source.
