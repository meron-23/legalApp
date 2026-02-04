import pool from '../config/database';

export const dbQuery = async (text: string, params?: any[]) => {
  try {
    const start = Date.now();
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    console.log('Executed query', { text, duration, rows: res.rowCount });
    return res;
  } catch (error) {
    console.error('Database query error:', error);
    throw error;
  }
};

// Common queries
export const userQueries = {
  findByEmail: `SELECT * FROM users WHERE email = $1 AND is_active = true`,
  createUser: `
    INSERT INTO users (email, password_hash, full_name, phone_number, user_type) 
    VALUES ($1, $2, $3, $4, $5) 
    RETURNING id, email, full_name, user_type, created_at
  `,
  updateUser: `UPDATE users SET full_name = $1, phone_number = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3`,
};

export const caseQueries = {
  searchCases: `
    SELECT 
      c.id,
      c.case_number,
      c.case_title,
      c.filing_date,
      c.case_status,
      c.case_type,
      cl.level_name as court_level,
      b.bench_name,
      b.bench_code,
      c.next_hearing_date,
      STRING_AGG(DISTINCT 
        CASE WHEN cp.party_type = 'plaintiff' THEN cp.party_name END, ', '
      ) FILTER (WHERE cp.party_type = 'plaintiff') as plaintiffs,
      STRING_AGG(DISTINCT 
        CASE WHEN cp.party_type = 'defendant' THEN cp.party_name END, ', '
      ) FILTER (WHERE cp.party_type = 'defendant') as defendants
    FROM cases c
    JOIN benches b ON c.bench_id = b.id
    JOIN court_levels cl ON b.court_level_id = cl.id
    LEFT JOIN case_parties cp ON c.id = cp.case_id
    WHERE 
      ($1::text IS NULL OR c.case_number ILIKE '%' || $1 || '%')
      AND ($2::text IS NULL OR 
        EXISTS (SELECT 1 FROM case_parties cp2 
                WHERE cp2.case_id = c.id 
                AND (cp2.party_name ILIKE '%' || $2 || '%' OR cp2.party_name ILIKE '%' || $2 || '%')))
      AND ($3::uuid IS NULL OR c.bench_id = $3)
      AND ($4::text IS NULL OR c.case_status = $4)
    GROUP BY c.id, c.case_number, c.case_title, c.filing_date, 
             c.case_status, c.case_type, cl.level_name, b.bench_name, 
             b.bench_code, c.next_hearing_date
    ORDER BY c.filing_date DESC
    LIMIT $5 OFFSET $6
  `,
  
  getCaseDetails: `
    SELECT 
      c.*,
      cl.level_name as court_level,
      b.bench_name,
      b.bench_code,
      b.location as bench_location,
      u.full_name as created_by_name,
      u.email as created_by_email,
      json_agg(
        json_build_object(
          'id', cp.id,
          'party_name', cp.party_name,
          'party_type', cp.party_type,
          'contact_info', cp.contact_info
        )
      ) FILTER (WHERE cp.id IS NOT NULL) as parties,
      json_agg(
        json_build_object(
          'id', cd.id,
          'document_name', cd.document_name,
          'document_type', cd.document_type,
          'uploaded_at', cd.uploaded_at
        )
      ) FILTER (WHERE cd.id IS NOT NULL) as documents
    FROM cases c
    JOIN benches b ON c.bench_id = b.id
    JOIN court_levels cl ON b.court_level_id = cl.id
    LEFT JOIN users u ON c.created_by = u.id
    LEFT JOIN case_parties cp ON c.id = cp.case_id
    LEFT JOIN case_documents cd ON c.id = cd.case_id
    WHERE c.id = $1
    GROUP BY c.id, cl.level_name, b.bench_name, b.bench_code, 
             b.location, u.full_name, u.email
  `,
};

export const appointmentQueries = {
  getUserAppointments: `
    SELECT 
      a.id,
      a.title,
      a.description,
      a.appointment_type,
      a.appointment_date,
      a.start_time,
      a.end_time,
      a.location,
      a.status,
      b.bench_name,
      cl.level_name as court_level,
      c.case_number,
      c.case_title,
      json_agg(
        json_build_object(
          'user_id', ap.user_id,
          'full_name', u.full_name,
          'email', u.email,
          'participant_type', ap.participant_type,
          'status', ap.status
        )
      ) FILTER (WHERE ap.user_id IS NOT NULL) as participants
    FROM appointments a
    LEFT JOIN benches b ON a.bench_id = b.id
    LEFT JOIN court_levels cl ON b.court_level_id = cl.id
    LEFT JOIN cases c ON a.case_id = c.id
    LEFT JOIN appointment_participants ap ON a.id = ap.appointment_id
    LEFT JOIN users u ON ap.user_id = u.id
    WHERE EXISTS (
      SELECT 1 FROM appointment_participants ap2 
      WHERE ap2.appointment_id = a.id AND ap2.user_id = $1
    )
    AND a.appointment_date >= CURRENT_DATE
    GROUP BY a.id, b.bench_name, cl.level_name, c.case_number, c.case_title
    ORDER BY a.appointment_date, a.start_time
  `,
};