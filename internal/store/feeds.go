package store

import (
	"context"
	"database/sql"
)

type Check struct {
	ID         string  `json:"id"`
	MonitorID  string  `json:"monitor_id"`
	OK         bool    `json:"ok"`
	StatusCode *int    `json:"status_code"`
	LatencyMS  int64   `json:"latency_ms"`
	ErrorCode  *string `json:"error_code"`
	CheckedAt  int64   `json:"checked_at"`
}

type Bucket struct {
	Start            int64    `json:"start_at"`
	End              int64    `json:"end_at"`
	Average          *float64 `json:"avg_latency_ms"`
	SuccessfulChecks int64    `json:"successful_checks"`
	FailedChecks     int64    `json:"failed_checks"`
}

type CheckFeed struct {
	Window  string   `json:"window"`
	From    int64    `json:"from"`
	To      int64    `json:"to"`
	Buckets []Bucket `json:"buckets"`
	Checks  []Check  `json:"checks"`
}

func Checks(ctx context.Context, db *sql.DB, id, window string, now int64) (CheckFeed, error) {
	hours, bucketHours := int64(24), int64(1)
	if window == "7d" {
		hours, bucketHours = 168, 6
	}
	width := bucketHours * 60 * 60 * 1000
	feed := CheckFeed{Window: window, From: now - hours*60*60*1000, To: now, Checks: []Check{}, Buckets: []Bucket{}}
	for start := feed.From; start < feed.To; start += width {
		feed.Buckets = append(feed.Buckets, Bucket{Start: start, End: start + width})
	}
	rows, err := db.QueryContext(ctx, `SELECT CAST((checked_at-?)/? AS INTEGER), AVG(CASE WHEN ok=1 THEN latency_ms END), COUNT(CASE WHEN ok=1 THEN 1 END), COUNT(CASE WHEN ok=0 THEN 1 END) FROM checks WHERE monitor_id=? AND checked_at>=? AND checked_at<? GROUP BY 1`, feed.From, width, id, feed.From, feed.To)
	if err != nil {
		return feed, err
	}
	for rows.Next() {
		var index int
		var average sql.NullFloat64
		var successful, failed int64
		if err = rows.Scan(&index, &average, &successful, &failed); err != nil {
			rows.Close()
			return feed, err
		}
		if index >= 0 && index < len(feed.Buckets) {
			bucket := &feed.Buckets[index]
			if average.Valid {
				bucket.Average = &average.Float64
			}
			bucket.SuccessfulChecks = successful
			bucket.FailedChecks = failed
		}
	}
	err = rows.Err()
	closeErr := rows.Close()
	if err != nil {
		return feed, err
	}
	if closeErr != nil {
		return feed, closeErr
	}
	rows, err = db.QueryContext(ctx, `SELECT id,monitor_id,ok,status_code,latency_ms,error_code,checked_at FROM checks WHERE monitor_id=? AND checked_at>=? AND checked_at<? ORDER BY checked_at DESC,id DESC LIMIT 50`, id, feed.From, feed.To)
	if err != nil {
		return feed, err
	}
	defer rows.Close()
	for rows.Next() {
		var c Check
		if err = rows.Scan(&c.ID, &c.MonitorID, &c.OK, &c.StatusCode, &c.LatencyMS, &c.ErrorCode, &c.CheckedAt); err != nil {
			return feed, err
		}
		feed.Checks = append(feed.Checks, c)
	}
	return feed, rows.Err()
}

type Incident struct {
	ID         string  `json:"id"`
	MonitorID  string  `json:"monitor_id"`
	StartedAt  int64   `json:"started_at"`
	ResolvedAt *int64  `json:"resolved_at"`
	Resolution *string `json:"resolution"`
}

func Incidents(ctx context.Context, db *sql.DB, monitorID string) ([]Incident, error) {
	query := `SELECT id,monitor_id,started_at,resolved_at,resolution FROM incidents`
	var args []any
	if monitorID != "" {
		query += " WHERE monitor_id=?"
		args = append(args, monitorID)
	}
	query += " ORDER BY started_at DESC,id DESC LIMIT 50"
	rows, err := db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	incidents := []Incident{}
	for rows.Next() {
		var i Incident
		if err = rows.Scan(&i.ID, &i.MonitorID, &i.StartedAt, &i.ResolvedAt, &i.Resolution); err != nil {
			return nil, err
		}
		incidents = append(incidents, i)
	}
	return incidents, rows.Err()
}
