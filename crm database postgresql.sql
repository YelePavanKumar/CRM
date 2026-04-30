-- PostgreSQL Database Schema for CRM
-- Converted from MySQL to PostgreSQL

-- Create database (run this separately as superuser: CREATE DATABASE crm;)
-- Then connect to the database: \c crm

-- Create ENUM types first
CREATE TYPE customer_type_enum AS ENUM ('PB', 'BQ', 'A');
CREATE TYPE customer_department_enum AS ENUM ('EEE', 'ECE', 'CSE', 'MECH');
CREATE TYPE enquiry_technical_demo_enum AS ENUM ('Required', 'Not Required');
CREATE TYPE fsn_product_feasibility_enum AS ENUM ('feasible', 'feasible_with_deviations', 'regretted');
CREATE TYPE fsn_status_enum AS ENUM ('draft', 'submitted to technical', 'assign employee', 'feasibility analysis', 'waiting for Tech Approval', 'technical approved', 'waiting for approval', 'approved', 'rejected');
CREATE TYPE settings_theme_enum AS ENUM ('light', 'dark', 'system');
-- Base values; also run proposal_ceo_approval_migration.sql for pending_ceo_approval + ceo_approved on existing DBs
CREATE TYPE proposal_status_enum AS ENUM ('draft', 'sent', 'accepted', 'rejected', 'expired');
CREATE TYPE proposal_salutation_enum AS ENUM ('Sir', 'Madam');
CREATE TYPE customerorder_status_enum AS ENUM ('pending', 'closed');
CREATE TYPE customerorder_product_status_enum AS ENUM ('pending', 'processing', 'shipped', 'delivered');
CREATE TYPE review_type_enum AS ENUM ('technical', 'commercial', 'sales_hod_approval');
CREATE TYPE review_status_enum AS ENUM ('pending', 'submitted', 'approved', 'rejected');

-- Create department table first (referenced by employee)
CREATE TABLE crm_department (
  department_id BIGSERIAL PRIMARY KEY,
  department_name VARCHAR(255) NOT NULL,
  department_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  department_modified_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Function to update modified_on timestamp
CREATE OR REPLACE FUNCTION update_department_modified_on()
RETURNS TRIGGER
LANGUAGE plpgsql
AS '
BEGIN
    NEW.department_modified_on = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
';
insert into crm_department(department_name)
VALUES
('Software Development'),
('HR'),
('Marketing'),
('R&D'),
('Top Management'),
('Application');

-- Function to update specific column names (for tables with different column names)
CREATE OR REPLACE FUNCTION update_modified_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql
AS '
BEGIN
  IF TG_TABLE_NAME = ''crm_employee'' THEN
    NEW.employee_modified_on = CURRENT_TIMESTAMP;

  ELSIF TG_TABLE_NAME = ''crm_branch'' THEN
    NEW.branch_modified_on = CURRENT_TIMESTAMP;

  ELSIF TG_TABLE_NAME = ''crm_organization_info'' THEN
    NEW.organization_modified_on = CURRENT_TIMESTAMP;

  ELSIF TG_TABLE_NAME = ''crm_customer'' THEN
    NEW.customer_modified_at = CURRENT_TIMESTAMP;

  ELSIF TG_TABLE_NAME = ''crm_employee_settings'' THEN
    NEW.settings_modified_on = CURRENT_TIMESTAMP;

  ELSIF TG_TABLE_NAME = ''crm_product'' THEN
    NEW.product_updated_at = CURRENT_TIMESTAMP;

  ELSIF TG_TABLE_NAME = ''crm_enquiry'' THEN
    NEW.enquiry_modified_on = CURRENT_TIMESTAMP;

  ELSIF TG_TABLE_NAME = ''crm_enquiry_product'' THEN
    NEW.enquiry_product_modified_on = CURRENT_TIMESTAMP;

  ELSIF TG_TABLE_NAME = ''crm_fsn'' THEN
    NEW.fsn_modified_on = CURRENT_TIMESTAMP;

  ELSIF TG_TABLE_NAME = ''crm_fsn_product'' THEN
    NEW.fsn_product_modified_on = CURRENT_TIMESTAMP;

  ELSIF TG_TABLE_NAME = ''crm_proposals'' THEN
    NEW.proposal_modified_on = CURRENT_TIMESTAMP;

  ELSIF TG_TABLE_NAME = ''crm_proposal_products'' THEN
    NEW.proposal_updated_on = CURRENT_TIMESTAMP;

  ELSIF TG_TABLE_NAME = ''crm_customerorder'' THEN
    NEW.customerorder_modified_on = CURRENT_TIMESTAMP;

  ELSIF TG_TABLE_NAME = ''crm_customerorder_products'' THEN
    NEW.customerorder_product_updated_on = CURRENT_TIMESTAMP;
  END IF;

  RETURN NEW;
END;
';


CREATE TABLE crm_employee (
  employee_id BIGSERIAL PRIMARY KEY,
  department_id BIGINT,
  employee_number VARCHAR(255),
  employee_first_name VARCHAR(255),
  employee_last_name VARCHAR(255),
  employee_short_name VARCHAR(255),
  employee_email VARCHAR(255),
  employee_dob DATE,
  employee_contact_number VARCHAR(10),
  employee_designation VARCHAR(255),
  employee_reporting_to VARCHAR(255),
  employee_digital_signature VARCHAR(255),
  employee_date_of_reliving DATE,
  employee_photo VARCHAR(255),
  employee_password VARCHAR(255) NOT NULL,
  employee_created_on TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  employee_modified_on TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT crm_employee_ibfk_1 FOREIGN KEY (department_id) REFERENCES crm_department (department_id)
);

CREATE UNIQUE INDEX employee_number_unique ON crm_employee (employee_number);
CREATE UNIQUE INDEX employee_short_name_unique ON crm_employee (employee_short_name);
CREATE UNIQUE INDEX employee_email_unique ON crm_employee (employee_email);
CREATE UNIQUE INDEX employee_contact_number_unique ON crm_employee (employee_contact_number);
CREATE INDEX department_id_idx ON crm_employee (department_id);

CREATE TRIGGER update_employee_modified_on
  BEFORE UPDATE ON crm_employee
  FOR EACH ROW
  EXECUTE FUNCTION update_modified_timestamp();

CREATE TABLE crm_branch (
  branch_id SERIAL PRIMARY KEY,
  branch_short_name VARCHAR(255) NOT NULL,
  branch_address_line1 VARCHAR(255),
  branch_address_line2 VARCHAR(255),
  branch_city VARCHAR(100),
  branch_state VARCHAR(100),
  branch_postal_code VARCHAR(20),
  branch_country VARCHAR(100),
  branch_phone VARCHAR(50),
  branch_email VARCHAR(100),
  branch_gst_number VARCHAR(50),
  branch_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  branch_modified_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  branch_created_by BIGINT,
  branch_modified_by BIGINT,
  CONSTRAINT crm_branch_ibfk_1 FOREIGN KEY (branch_created_by) REFERENCES crm_employee (employee_id),
  CONSTRAINT crm_branch_ibfk_2 FOREIGN KEY (branch_modified_by) REFERENCES crm_employee (employee_id)
);

CREATE INDEX branch_created_by_idx ON crm_branch (branch_created_by);
CREATE INDEX branch_modified_by_idx ON crm_branch (branch_modified_by);

CREATE TRIGGER update_branch_modified_on
  BEFORE UPDATE ON crm_branch
  FOR EACH ROW
  EXECUTE FUNCTION update_modified_timestamp();

INSERT INTO crm_branch (
  branch_short_name,
  branch_address_line1,
  branch_address_line2,
  branch_city,
  branch_state,
  branch_postal_code,
  branch_country,
  branch_phone,
  branch_email,
  branch_gst_number,
  branch_created_by,
  branch_modified_by
) VALUES (
  'TSPL-HYD',
  '12-1-2/3, 1st Floor, 2nd Floor, Srinivasa Colony, Opp. PMR Convention',
  'Bandlaguda Main Road, Nagole',
  'Hyderabad',
  'Telangana',
  '500068',
  'India',
  '040-24228229',
  'sales@techfluent.in',
  '36AAGCT1031P1Z6',
  NULL,
  NULL
);

INSERT INTO crm_branch (
  branch_short_name,
  branch_address_line1,
  branch_address_line2,
  branch_city,
  branch_state,
  branch_postal_code,
  branch_country,
  branch_phone,
  branch_email,
  branch_gst_number,
  branch_created_by,
  branch_modified_by
) VALUES (
  'TSPL-BLR',
  'G-419, 4th Floor, Gamma Block',
  'Sigma Soft Tech Park, Whitefield Road, Varthur Hobli',
  'Bangalore',
  'Karnataka',
  '560066',
  'India',
  '040-24228229',
  'sales@techfluent.in',
  '29AAGCT1031P1Z1',
  NULL,
  NULL
);

CREATE TABLE crm_organization_info (
  organization_id SERIAL PRIMARY KEY,
  organization_company_name VARCHAR(255) NOT NULL,
  branch_id INT,
  organization_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  organization_modified_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  organization_created_by BIGINT,
  organization_modified_by BIGINT,
  CONSTRAINT crm_organization_info_ibfk_1 FOREIGN KEY (branch_id) REFERENCES crm_branch (branch_id),
  CONSTRAINT crm_organization_info_ibfk_2 FOREIGN KEY (organization_created_by) REFERENCES crm_employee (employee_id),
  CONSTRAINT crm_organization_info_ibfk_3 FOREIGN KEY (organization_modified_by) REFERENCES crm_employee (employee_id)
);

CREATE INDEX branch_id_idx ON crm_organization_info (branch_id);
CREATE INDEX organization_created_by_idx ON crm_organization_info (organization_created_by);
CREATE INDEX organization_modified_by_idx ON crm_organization_info (organization_modified_by);

CREATE TRIGGER update_organization_modified_on
  BEFORE UPDATE ON crm_organization_info
  FOR EACH ROW
  EXECUTE FUNCTION update_modified_timestamp();

CREATE TABLE crm_customer (
  customer_id SERIAL PRIMARY KEY,
  customer_name VARCHAR(255) NOT NULL,
  customer_short_name VARCHAR(50),
  customer_contact_person VARCHAR(255),
  customer_address TEXT,
  customer_mail_id VARCHAR(255),
  customer_contact_number VARCHAR(20),
  customer_gst_num VARCHAR(30),
  customer_country VARCHAR(100),
  customer_active BOOLEAN DEFAULT TRUE,
  customer_type customer_type_enum,
  customer_department customer_department_enum,
  customer_created_by VARCHAR(100),
  customer_modified_by VARCHAR(100),
  customer_created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  customer_modified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER update_customer_modified_at
  BEFORE UPDATE ON crm_customer
  FOR EACH ROW
  EXECUTE FUNCTION update_modified_timestamp();

CREATE TABLE crm_notifications (
  notification_id BIGSERIAL PRIMARY KEY,
  employee_id BIGINT NOT NULL,
  notification_type VARCHAR(50) DEFAULT 'general',
  notification_title VARCHAR(255) NOT NULL,
  notification_message TEXT,
  notification_link_url VARCHAR(500),
  notification_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  notification_read_on TIMESTAMP,
  CONSTRAINT crm_notifications_ibfk_1 FOREIGN KEY (employee_id) REFERENCES crm_employee (employee_id) ON DELETE CASCADE
);

CREATE INDEX idx_notifications_employee ON crm_notifications (employee_id);
CREATE INDEX idx_notifications_unread ON crm_notifications (employee_id, notification_read_on);

CREATE TABLE crm_employee_settings (
  employee_id BIGINT PRIMARY KEY,
  notification_email BOOLEAN DEFAULT TRUE,
  notification_push BOOLEAN DEFAULT TRUE,
  settings_theme settings_theme_enum DEFAULT 'system',
  settings_timezone VARCHAR(100) DEFAULT 'UTC',
  settings_language VARCHAR(20) DEFAULT 'en',
  notify_on_enquiry_assign BOOLEAN DEFAULT TRUE,
  notify_on_fsn_status BOOLEAN DEFAULT TRUE,
  settings_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  settings_modified_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT crm_employee_settings_ibfk_1 FOREIGN KEY (employee_id) REFERENCES crm_employee (employee_id) ON DELETE CASCADE
);

CREATE TRIGGER update_employee_settings_modified_on
  BEFORE UPDATE ON crm_employee_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_modified_timestamp();

CREATE TABLE crm_password_reset_codes (
  id SERIAL PRIMARY KEY,
  employee_id INT NOT NULL,
  verification_code VARCHAR(6) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  used BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_employee_code ON crm_password_reset_codes (employee_id, verification_code);
CREATE INDEX idx_expires ON crm_password_reset_codes (expires_at);

CREATE TABLE crm_product (
  product_id SERIAL PRIMARY KEY,
  product_name VARCHAR(255) NOT NULL,
  product_code VARCHAR(100) NOT NULL,
  product_short_name VARCHAR(100),
  product_type VARCHAR(100) NOT NULL,
  product_model_number VARCHAR(100),
  product_description TEXT,
  product_uom VARCHAR(50),
  product_created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  product_updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER update_product_updated_at
  BEFORE UPDATE ON crm_product
  FOR EACH ROW
  EXECUTE FUNCTION update_modified_timestamp();

CREATE TABLE crm_enquiry (
  enquiry_id BIGSERIAL PRIMARY KEY,
  enquiry_number VARCHAR(50) NOT NULL,
  enquiry_name VARCHAR(255) NOT NULL,
  enquiry_contact_name VARCHAR(255),
  enquiry_type VARCHAR(50),
  enquiry_source VARCHAR(100),
  enquiry_assigned_to BIGINT,
  enquiry_branch_id INT,
  enquiry_campaign_source VARCHAR(255),
  enquiry_weighted_revenue DECIMAL(15,2),
  enquiry_organization_name VARCHAR(255),
  enquiry_customer_id INT,
  enquiry_customer_name VARCHAR(255),
  enquiry_amount DECIMAL(15,2),
  enquiry_expected_close_date DATE,
  enquiry_close_date DATE,
  enquiry_next_step VARCHAR(255),
  enquiry_sales_stage VARCHAR(100),
  enquiry_probability INT,
  enquiry_description TEXT,
  enquiry_comments TEXT,
  enquiry_technical_demo_required enquiry_technical_demo_enum DEFAULT 'Not Required',
  enquiry_security_deposit_required BOOLEAN DEFAULT FALSE,
  enquiry_security_deposit_amount DECIMAL(15,2),
  enquiry_tender_fee_required BOOLEAN DEFAULT FALSE,
  enquiry_tender_fee_amount DECIMAL(15,2),
  enquiry_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  enquiry_created_by BIGINT,
  enquiry_modified_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  enquiry_modified_by BIGINT,
  CONSTRAINT crm_enquiry_ibfk_1 FOREIGN KEY (enquiry_assigned_to) REFERENCES crm_employee (employee_id),
  CONSTRAINT crm_enquiry_ibfk_2 FOREIGN KEY (enquiry_branch_id) REFERENCES crm_branch (branch_id),
  CONSTRAINT crm_enquiry_ibfk_3 FOREIGN KEY (enquiry_created_by) REFERENCES crm_employee (employee_id),
  CONSTRAINT crm_enquiry_ibfk_4 FOREIGN KEY (enquiry_modified_by) REFERENCES crm_employee (employee_id),
  CONSTRAINT fk_enquiry_customer FOREIGN KEY (enquiry_customer_id) REFERENCES crm_customer (customer_id)
);

CREATE INDEX enquiry_assigned_to_idx ON crm_enquiry (enquiry_assigned_to);
CREATE INDEX enquiry_branch_id_idx ON crm_enquiry (enquiry_branch_id);
CREATE INDEX enquiry_created_by_idx ON crm_enquiry (enquiry_created_by);
CREATE INDEX enquiry_modified_by_idx ON crm_enquiry (enquiry_modified_by);
CREATE INDEX idx_enquiry_customer ON crm_enquiry (enquiry_customer_id);

CREATE TRIGGER update_enquiry_modified_on
  BEFORE UPDATE ON crm_enquiry
  FOR EACH ROW
  EXECUTE FUNCTION update_modified_timestamp();

-- Function to auto-generate enquiry number
CREATE OR REPLACE FUNCTION generate_enquiry_number()
RETURNS TRIGGER AS $$
DECLARE
  next_seq INT := 1;
  fy_start INT;
  fy_end INT;
  fy_text TEXT;
  current_date_val TIMESTAMP;
BEGIN
  current_date_val := COALESCE(NEW.enquiry_created_on, NOW());
  
  -- Financial Year Logic (Starts April 1st)
  IF EXTRACT(MONTH FROM current_date_val) >= 4 THEN
    fy_start := EXTRACT(YEAR FROM current_date_val);
  ELSE
    fy_start := EXTRACT(YEAR FROM current_date_val) - 1;
  END IF;
  fy_end := (fy_start + 1) % 100;
  fy_text := fy_start || '-' || LPAD(fy_end::TEXT, 2, '0');
  
  -- Get max sequence for the current financial year
  SELECT COALESCE(
    MAX(
      CAST(
        SPLIT_PART(enquiry_number, '/', 3) AS INTEGER
      )
    ), 0
  ) + 1
  INTO next_seq
  FROM crm_enquiry
  WHERE enquiry_number LIKE 'EQ/' || fy_text || '/%';
  
  -- Construct the enquiry number
  NEW.enquiry_number := 'EQ/' || fy_text || '/' || next_seq;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_auto_generate_enquiry_number
  BEFORE INSERT ON crm_enquiry
  FOR EACH ROW
  EXECUTE FUNCTION generate_enquiry_number();

CREATE TABLE crm_enquiry_product (
  enquiry_product_id BIGSERIAL PRIMARY KEY,
  enquiry_id BIGINT NOT NULL,
  product_id INT NOT NULL,
  customer_description TEXT,
  enquiry_product_quantity INT NOT NULL DEFAULT 1,
  enquiry_product_price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  enquiry_product_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  enquiry_product_modified_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT crm_enquiry_product_ibfk_1 FOREIGN KEY (enquiry_id) REFERENCES crm_enquiry (enquiry_id) ON DELETE CASCADE,
  CONSTRAINT crm_enquiry_product_ibfk_2 FOREIGN KEY (product_id) REFERENCES crm_product (product_id) ON DELETE CASCADE
);

CREATE INDEX enquiry_id_idx ON crm_enquiry_product (enquiry_id);
CREATE INDEX product_id_idx ON crm_enquiry_product (product_id);

CREATE TRIGGER update_enquiry_product_modified_on
  BEFORE UPDATE ON crm_enquiry_product
  FOR EACH ROW
  EXECUTE FUNCTION update_modified_timestamp();

CREATE TABLE crm_enquiry_attachment (
  enquiry_attachment_id BIGSERIAL PRIMARY KEY,
  enquiry_id BIGINT NOT NULL,
  enquiry_attachment_file_name VARCHAR(255),
  enquiry_attachment_file_path VARCHAR(512),
  enquiry_attachment_uploaded_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  enquiry_attachment_uploaded_by BIGINT,
  CONSTRAINT crm_enquiry_attachment_ibfk_1 FOREIGN KEY (enquiry_id) REFERENCES crm_enquiry (enquiry_id) ON DELETE CASCADE,
  CONSTRAINT crm_enquiry_attachment_ibfk_2 FOREIGN KEY (enquiry_attachment_uploaded_by) REFERENCES crm_employee (employee_id)
);

CREATE INDEX enquiry_attachment_enquiry_id_idx ON crm_enquiry_attachment (enquiry_id);
CREATE INDEX enquiry_attachment_uploaded_by_idx ON crm_enquiry_attachment (enquiry_attachment_uploaded_by);

CREATE TABLE crm_enquiry_comment (
  enquiry_comment_id BIGSERIAL PRIMARY KEY,
  enquiry_id BIGINT NOT NULL,
  enquiry_comment_text TEXT NOT NULL,
  enquiry_comment_commented_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  enquiry_comment_commented_by BIGINT,
  CONSTRAINT crm_enquiry_comment_ibfk_1 FOREIGN KEY (enquiry_id) REFERENCES crm_enquiry (enquiry_id) ON DELETE CASCADE,
  CONSTRAINT crm_enquiry_comment_ibfk_2 FOREIGN KEY (enquiry_comment_commented_by) REFERENCES crm_employee (employee_id)
);

CREATE INDEX enquiry_comment_enquiry_id_idx ON crm_enquiry_comment (enquiry_id);
CREATE INDEX enquiry_comment_commented_by_idx ON crm_enquiry_comment (enquiry_comment_commented_by);

CREATE TABLE crm_status (
  status_id BIGSERIAL PRIMARY KEY,
  status_enquiry_id BIGINT NOT NULL,
  status_remarks TEXT,
  status_updated_date DATE NOT NULL,
  status_updated_time TIME NOT NULL,
  status_user_id BIGINT,
  CONSTRAINT crm_status_ibfk_1 FOREIGN KEY (status_enquiry_id) REFERENCES crm_enquiry (enquiry_id) ON DELETE CASCADE,
  CONSTRAINT crm_status_ibfk_2 FOREIGN KEY (status_user_id) REFERENCES crm_employee (employee_id) ON DELETE SET NULL
);

CREATE INDEX idx_status_enquiry_id ON crm_status (status_enquiry_id);
CREATE INDEX idx_status_updated_date ON crm_status (status_updated_date);
CREATE INDEX idx_status_user_id ON crm_status (status_user_id);
CREATE INDEX idx_status_remarks ON crm_status USING gin(to_tsvector('english', status_remarks));

CREATE TABLE crm_fsn (
  fsn_id SERIAL PRIMARY KEY,
  enquiry_id BIGINT NOT NULL,
  enquiry_date DATE,
  fsn_num VARCHAR(50) NOT NULL,
  fsn_date DATE NOT NULL,
  fsn_organization_name VARCHAR(255),
  fsn_contact_name VARCHAR(255),
  fsn_target_date DATE,
  fsn_required_delivery_schedules TEXT,
  fsn_test_procedures TEXT,
  fsn_payment_terms TEXT,
  fsn_delivery_schedules TEXT,
  fsn_statutory_remarks TEXT,
  fsn_other_info TEXT,
  fsn_flag_status INT,
  fsn_branch_id INT,
  fsn_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  fsn_modified_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  fsn_created_by BIGINT,
  fsn_modified_by BIGINT,
  fsn_technical_required BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT crm_fsn_ibfk_1 FOREIGN KEY (enquiry_id) REFERENCES crm_enquiry (enquiry_id),
  CONSTRAINT crm_fsn_ibfk_2 FOREIGN KEY (fsn_branch_id) REFERENCES crm_branch (branch_id),
  CONSTRAINT crm_fsn_ibfk_3 FOREIGN KEY (fsn_created_by) REFERENCES crm_employee (employee_id),
  CONSTRAINT crm_fsn_ibfk_4 FOREIGN KEY (fsn_modified_by) REFERENCES crm_employee (employee_id)
);

CREATE UNIQUE INDEX fsn_num_unique ON crm_fsn (fsn_num);
CREATE INDEX fsn_created_by_idx ON crm_fsn (fsn_created_by);
CREATE INDEX fsn_modified_by_idx ON crm_fsn (fsn_modified_by);
CREATE INDEX idx_enquiry_id ON crm_fsn (enquiry_id);
CREATE INDEX idx_fsn_num ON crm_fsn (fsn_num);
CREATE INDEX idx_fsn_branch_id ON crm_fsn (fsn_branch_id);

CREATE TRIGGER update_fsn_modified_on
  BEFORE UPDATE ON crm_fsn
  FOR EACH ROW
  EXECUTE FUNCTION update_modified_timestamp();

CREATE TABLE crm_fsn_product (
  fsn_product_id SERIAL PRIMARY KEY,
  fsn_id INT NOT NULL,
  product_id INT NOT NULL,
  fsn_product_qty INT NOT NULL DEFAULT 0,
  fsn_product_feasibility fsn_product_feasibility_enum DEFAULT 'feasible',
  fsn_product_bom_cost DECIMAL(15,2) DEFAULT 0.00,
  fsn_product_comments TEXT,
  fsn_technical_comments TEXT,
  fsn_hod_comment TEXT,
  fsn_status fsn_status_enum DEFAULT 'draft',
  fsn_product_flag_status INT,
  fsn_department_id BIGINT,
  fsn_product_assign_to BIGINT,
  fsn_product_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  fsn_product_modified_on TIMESTAMP,
  fsn_product_modified_by BIGINT,
  fsn_proposal_price DECIMAL(10,2),
  fsn_proposal_price_comments TEXT,
  CONSTRAINT crm_fsn_product_ibfk_1 FOREIGN KEY (fsn_id) REFERENCES crm_fsn (fsn_id) ON DELETE CASCADE,
  CONSTRAINT crm_fsn_product_ibfk_2 FOREIGN KEY (product_id) REFERENCES crm_product (product_id) ON DELETE CASCADE,
  CONSTRAINT crm_fsn_product_ibfk_3 FOREIGN KEY (fsn_department_id) REFERENCES crm_department (department_id),
  CONSTRAINT crm_fsn_product_ibfk_4 FOREIGN KEY (fsn_product_assign_to) REFERENCES crm_employee (employee_id),
  CONSTRAINT fk_fsn_product_modified_by FOREIGN KEY (fsn_product_modified_by) REFERENCES crm_employee (employee_id)
);

CREATE INDEX idx_fsn_id ON crm_fsn_product (fsn_id);
CREATE INDEX idx_product_id ON crm_fsn_product (product_id);
CREATE INDEX idx_fsn_department_id ON crm_fsn_product (fsn_department_id);
CREATE INDEX idx_fsn_product_assign_to ON crm_fsn_product (fsn_product_assign_to);
CREATE INDEX idx_fsn_product_modified_by ON crm_fsn_product (fsn_product_modified_by);

CREATE TRIGGER update_fsn_product_modified_on
  BEFORE UPDATE ON crm_fsn_product
  FOR EACH ROW
  EXECUTE FUNCTION update_modified_timestamp();

CREATE TABLE crm_fsn_attachment (
  fsn_attachment_id SERIAL PRIMARY KEY,
  fsn_id INT NOT NULL,
  fsn_product_id INT,
  fsn_attachment_file_name VARCHAR(255) NOT NULL,
  fsn_attachment_file_size BIGINT,
  fsn_attachment_file_type VARCHAR(100),
  fsn_attachment_file_url VARCHAR(500),
  fsn_attachment_file_path VARCHAR(500),
  fsn_attachment_uploaded_by INT,
  fsn_attachment_uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT crm_fsn_attachment_ibfk_1 FOREIGN KEY (fsn_id) REFERENCES crm_fsn (fsn_id) ON DELETE CASCADE,
  CONSTRAINT crm_fsn_attachment_ibfk_2 FOREIGN KEY (fsn_product_id) REFERENCES crm_fsn_product (fsn_product_id) ON DELETE CASCADE
);

CREATE INDEX idx_fsn_attachment_fsn_id ON crm_fsn_attachment (fsn_id);
CREATE INDEX idx_fsn_attachment_product_id ON crm_fsn_attachment (fsn_product_id);

CREATE TABLE crm_proposals (
  proposal_id SERIAL PRIMARY KEY,
  enquiry_id BIGINT NOT NULL,
  organization_id INT,
  proposal_customer_id INT,
  proposal_branch_id INT,
  proposal_num VARCHAR(50) NOT NULL,
  proposal_date DATE,
  proposal_validity_date DATE,
  proposal_organization_name VARCHAR(255),
  proposal_contact_name VARCHAR(255),
  proposal_delivery_terms TEXT,
  proposal_payment_terms TEXT,
  proposal_remarks TEXT,
  proposal_total_value DECIMAL(15,2) DEFAULT 0.00,
  proposal_subtotal DECIMAL(15,2) DEFAULT 0.00,
  proposal_tax_rate DECIMAL(4,2) DEFAULT 0.00,
  proposal_tax_amount DECIMAL(15,2) DEFAULT 0.00,
  proposal_grand_total DECIMAL(15,2) DEFAULT 0.00,
  proposal_validity_period VARCHAR(100),
  proposal_validity_of_quotation TEXT,
  proposal_rights TEXT,
  proposal_licensing TEXT,
  proposal_order_cancellation TEXT,
  proposal_techfluent_support TEXT,
  proposal_payment_mode TEXT,
  proposal_installation VARCHAR(255),
  proposal_warranty VARCHAR(255),
  proposal_cancellation_policy TEXT,
  proposal_status proposal_status_enum DEFAULT 'draft',
  proposal_sent_to_customer BOOLEAN DEFAULT FALSE,
  proposal_sent_at TIMESTAMP,
  proposal_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  proposal_modified_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  proposal_created_by BIGINT,
  proposal_modified_by BIGINT,
  proposal_authority VARCHAR(255),
  proposal_salutation proposal_salutation_enum,
  CONSTRAINT crm_proposals_ibfk_1 FOREIGN KEY (enquiry_id) REFERENCES crm_enquiry (enquiry_id) ON DELETE CASCADE,
  CONSTRAINT crm_proposals_ibfk_2 FOREIGN KEY (organization_id) REFERENCES crm_organization_info (organization_id) ON DELETE SET NULL,
  CONSTRAINT crm_proposals_ibfk_3 FOREIGN KEY (proposal_customer_id) REFERENCES crm_customer (customer_id) ON DELETE SET NULL,
  CONSTRAINT crm_proposals_ibfk_4 FOREIGN KEY (proposal_branch_id) REFERENCES crm_branch (branch_id) ON DELETE SET NULL,
  CONSTRAINT crm_proposals_ibfk_5 FOREIGN KEY (proposal_created_by) REFERENCES crm_employee (employee_id),
  CONSTRAINT crm_proposals_ibfk_6 FOREIGN KEY (proposal_modified_by) REFERENCES crm_employee (employee_id)
);

CREATE UNIQUE INDEX proposal_num_unique ON crm_proposals (proposal_num);
CREATE INDEX proposal_created_by_idx ON crm_proposals (proposal_created_by);
CREATE INDEX proposal_modified_by_idx ON crm_proposals (proposal_modified_by);
CREATE INDEX idx_proposal_num ON crm_proposals (proposal_num);
CREATE INDEX idx_enquiry_id ON crm_proposals (enquiry_id);
CREATE INDEX idx_organization_id ON crm_proposals (organization_id);
CREATE INDEX idx_proposal_customer_id ON crm_proposals (proposal_customer_id);
CREATE INDEX idx_proposal_branch_id ON crm_proposals (proposal_branch_id);
CREATE INDEX idx_status ON crm_proposals (proposal_status);
CREATE INDEX idx_proposal_created_on ON crm_proposals (proposal_created_on);
CREATE INDEX idx_proposal_grand_total ON crm_proposals (proposal_grand_total);
CREATE INDEX idx_proposal_tax_rate ON crm_proposals (proposal_tax_rate);

CREATE TRIGGER update_proposal_modified_on
  BEFORE UPDATE ON crm_proposals
  FOR EACH ROW
  EXECUTE FUNCTION update_modified_timestamp();

CREATE TABLE crm_proposal_products (
  proposal_product_id SERIAL PRIMARY KEY,
  proposal_id INT NOT NULL,
  product_id INT NOT NULL,
  proposal_product_qty DECIMAL(10,2) NOT NULL DEFAULT 1.00,
  proposal_unit_price DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  proposal_subtotal DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  proposal_gst_rate DECIMAL(4,2) DEFAULT 18.00,
  proposal_gst_amount DECIMAL(15,2) DEFAULT 0.00,
  proposal_total_price DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  proposal_delivery_time VARCHAR(255),
  proposal_extra_information TEXT,
  proposal_comments TEXT,
  proposal_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  proposal_updated_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT crm_proposal_products_ibfk_1 FOREIGN KEY (proposal_id) REFERENCES crm_proposals (proposal_id) ON DELETE CASCADE,
  CONSTRAINT crm_proposal_products_ibfk_2 FOREIGN KEY (product_id) REFERENCES crm_product (product_id) ON DELETE CASCADE
);

CREATE INDEX idx_proposal_products_proposal_id ON crm_proposal_products (proposal_id);
CREATE INDEX idx_proposal_products_product_id ON crm_proposal_products (product_id);
CREATE INDEX idx_proposal_gst_rate ON crm_proposal_products (proposal_gst_rate);

CREATE TRIGGER update_proposal_products_updated_on
  BEFORE UPDATE ON crm_proposal_products
  FOR EACH ROW
  EXECUTE FUNCTION update_modified_timestamp();

CREATE TABLE crm_proposal_attachments (
  proposal_attachment_id SERIAL PRIMARY KEY,
  proposal_id INT NOT NULL,
  proposal_file_name VARCHAR(255) NOT NULL,
  proposal_file_path VARCHAR(500) NOT NULL,
  proposal_file_type VARCHAR(100),
  proposal_file_size BIGINT,
  proposal_uploaded_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  proposal_uploaded_by BIGINT,
  CONSTRAINT crm_proposal_attachments_ibfk_1 FOREIGN KEY (proposal_id) REFERENCES crm_proposals (proposal_id) ON DELETE CASCADE,
  CONSTRAINT crm_proposal_attachments_ibfk_2 FOREIGN KEY (proposal_uploaded_by) REFERENCES crm_employee (employee_id)
);

CREATE INDEX idx_proposal_attachments_proposal_id ON crm_proposal_attachments (proposal_id);
CREATE INDEX idx_proposal_uploaded_by ON crm_proposal_attachments (proposal_uploaded_by);

CREATE TABLE crm_customerorder (
  customerorder_id SERIAL PRIMARY KEY,
  proposal_id INT NOT NULL,
  enquiry_id BIGINT,
  organization_id INT,
  customer_id INT,
  branch_id INT,
  customerorder_num VARCHAR(50) NOT NULL,
  customerorder_so_no VARCHAR(100),
  customerorder_order_reference VARCHAR(50) DEFAULT 'SO No',
  customerorder_date DATE NOT NULL,
  customerorder_expected_delivery_date DATE,
  customerorder_billing_address_line1 VARCHAR(255),
  customerorder_billing_address_line2 VARCHAR(255),
  customerorder_billing_city VARCHAR(100),
  customerorder_billing_state VARCHAR(100),
  customerorder_billing_postal_code VARCHAR(20),
  customerorder_billing_country VARCHAR(100) DEFAULT 'India',
  customerorder_shipping_address_line1 VARCHAR(255),
  customerorder_shipping_address_line2 VARCHAR(255),
  customerorder_shipping_city VARCHAR(100),
  customerorder_shipping_state VARCHAR(100),
  customerorder_shipping_postal_code VARCHAR(20),
  customerorder_shipping_country VARCHAR(100) DEFAULT 'India',
  customerorder_shipping_same_as_billing BOOLEAN DEFAULT TRUE,
  customerorder_subtotal DECIMAL(15,2) DEFAULT 0.00,
  customerorder_total_gst DECIMAL(15,2) DEFAULT 0.00,
  customerorder_grand_total DECIMAL(15,2) DEFAULT 0.00,
  customerorder_delivery_terms TEXT,
  customerorder_payment_terms TEXT,
  customerorder_acceptance_terms TEXT,
  customerorder_acceptance_deadline DATE,
  customerorder_delivery_schedule TEXT,
  customerorder_delivery_milestones TEXT,
  customerorder_place_of_delivery VARCHAR(500),
  customerorder_delivery_location_details TEXT,
  customerorder_ld_applicable BOOLEAN DEFAULT FALSE,
  customerorder_ld_percentage DECIMAL(5,2),
  customerorder_ld_max_amount DECIMAL(15,2),
  customerorder_ld_terms TEXT,
  customerorder_mode_of_dispatch VARCHAR(255),
  customerorder_dispatch_details TEXT,
  customerorder_taxes_duties TEXT,
  customerorder_tax_compliance_terms TEXT,
  customerorder_inspection_terms TEXT,
  customerorder_acceptance_criteria TEXT,
  customerorder_inspection_location VARCHAR(255),
  customerorder_rejection_terms TEXT,
  customerorder_rejection_timeframe VARCHAR(100),
  customerorder_replacement_terms TEXT,
  customerorder_warranty_period VARCHAR(100),
  customerorder_warranty_terms TEXT,
  customerorder_guarantee_terms TEXT,
  customerorder_warranty_start_date DATE,
  customerorder_performance_security_required BOOLEAN DEFAULT FALSE,
  customerorder_performance_security_type VARCHAR(100),
  customerorder_performance_security_percentage DECIMAL(5,2),
  customerorder_performance_security_amount DECIMAL(15,2),
  customerorder_performance_security_terms TEXT,
  customerorder_confidentiality_terms TEXT,
  customerorder_data_security_terms TEXT,
  customerorder_nda_required BOOLEAN DEFAULT FALSE,
  customerorder_technical_specifications TEXT,
  customerorder_compliance_standards TEXT,
  customerorder_certification_required TEXT,
  customerorder_termination_terms TEXT,
  customerorder_risk_purchase_clause TEXT,
  customerorder_termination_notice_period VARCHAR(100),
  customerorder_arbitration_terms TEXT,
  customerorder_jurisdiction VARCHAR(255),
  customerorder_governing_law VARCHAR(255),
  customerorder_force_majeure_terms TEXT,
  customerorder_force_majeure_notification_period VARCHAR(100),
  customerorder_packing_requirements TEXT,
  customerorder_documentation_requirements TEXT,
  customerorder_labeling_requirements TEXT,
  customerorder_documents_required TEXT,
  customerorder_document_submission_deadline DATE,
  customerorder_document_submission_format TEXT,
  customerorder_additional_terms TEXT,
  customerorder_special_conditions TEXT,
  customerorder_annexures TEXT,
  customerorder_status customerorder_status_enum DEFAULT 'pending',
  customerorder_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  customerorder_modified_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  customerorder_created_by BIGINT,
  customerorder_modified_by BIGINT,
  CONSTRAINT crm_customerorder_ibfk_1 FOREIGN KEY (proposal_id) REFERENCES crm_proposals (proposal_id) ON DELETE RESTRICT,
  CONSTRAINT crm_customerorder_ibfk_2 FOREIGN KEY (enquiry_id) REFERENCES crm_enquiry (enquiry_id) ON DELETE SET NULL,
  CONSTRAINT crm_customerorder_ibfk_3 FOREIGN KEY (organization_id) REFERENCES crm_organization_info (organization_id) ON DELETE SET NULL,
  CONSTRAINT crm_customerorder_ibfk_4 FOREIGN KEY (customer_id) REFERENCES crm_customer (customer_id) ON DELETE SET NULL,
  CONSTRAINT crm_customerorder_ibfk_5 FOREIGN KEY (branch_id) REFERENCES crm_branch (branch_id) ON DELETE SET NULL,
  CONSTRAINT crm_customerorder_ibfk_6 FOREIGN KEY (customerorder_created_by) REFERENCES crm_employee (employee_id),
  CONSTRAINT crm_customerorder_ibfk_7 FOREIGN KEY (customerorder_modified_by) REFERENCES crm_employee (employee_id)
);
ALTER TYPE customerorder_status_enum
ADD VALUE 'approved';

CREATE UNIQUE INDEX customerorder_num_unique ON crm_customerorder (customerorder_num);
CREATE INDEX customerorder_created_by_idx ON crm_customerorder (customerorder_created_by);
CREATE INDEX customerorder_modified_by_idx ON crm_customerorder (customerorder_modified_by);
CREATE INDEX idx_order_num ON crm_customerorder (customerorder_num);
CREATE INDEX idx_proposal_id ON crm_customerorder (proposal_id);
CREATE INDEX idx_enquiry_id ON crm_customerorder (enquiry_id);
CREATE INDEX idx_organization_id ON crm_customerorder (organization_id);
CREATE INDEX idx_customer_id ON crm_customerorder (customer_id);
CREATE INDEX idx_branch_id ON crm_customerorder (branch_id);
CREATE INDEX idx_order_status ON crm_customerorder (customerorder_status);
CREATE INDEX idx_order_date ON crm_customerorder (customerorder_date);
CREATE INDEX idx_order_created_on ON crm_customerorder (customerorder_created_on);

CREATE TRIGGER update_customerorder_modified_on
  BEFORE UPDATE ON crm_customerorder
  FOR EACH ROW
  EXECUTE FUNCTION update_modified_timestamp();

CREATE TABLE crm_customerorder_products (
  customerorder_product_id SERIAL PRIMARY KEY,
  customerorder_id INT NOT NULL,
  product_id INT NOT NULL,
  customerorder_product_qty DECIMAL(10,2) DEFAULT 1.00,
  customerorder_unit_price DECIMAL(15,2) DEFAULT 0.00,
  customerorder_subtotal DECIMAL(15,2) DEFAULT 0.00,
  customerorder_gst_rate DECIMAL(4,2) DEFAULT 18.00,
  customerorder_gst_amount DECIMAL(15,2) DEFAULT 0.00,
  customerorder_total_price DECIMAL(15,2) DEFAULT 0.00,
  customerorder_product_delivered_qty DECIMAL(10,2) DEFAULT 0.00,
  customerorder_product_status customerorder_product_status_enum DEFAULT 'pending',
  customerorder_product_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  customerorder_product_updated_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT crm_customerorder_products_ibfk_1 FOREIGN KEY (customerorder_id) REFERENCES crm_customerorder (customerorder_id) ON DELETE CASCADE,
  CONSTRAINT crm_customerorder_products_ibfk_2 FOREIGN KEY (product_id) REFERENCES crm_product (product_id) ON DELETE RESTRICT
);

CREATE INDEX idx_customerorder_products_customerorder_id ON crm_customerorder_products (customerorder_id);
CREATE INDEX idx_customerorder_products_product_id ON crm_customerorder_products (product_id);

CREATE TRIGGER update_customerorder_products_updated_on
  BEFORE UPDATE ON crm_customerorder_products
  FOR EACH ROW
  EXECUTE FUNCTION update_modified_timestamp();

CREATE TABLE crm_customerorder_product_breakups (
    breakup_id SERIAL PRIMARY KEY,

    customerorder_product_id INT NOT NULL,

    breakup_quantity DECIMAL(10,2) NOT NULL,
    breakup_delivery_date DATE NOT NULL,

    breakup_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    breakup_modified_on TIMESTAMP NULL,

    breakup_created_by BIGINT,
    breakup_modified_by BIGINT,

    CONSTRAINT fk_customerorder_product_breakup
        FOREIGN KEY (customerorder_product_id)
        REFERENCES crm_customerorder_products (customerorder_product_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_breakup_created_by
        FOREIGN KEY (breakup_created_by)
        REFERENCES crm_employee (employee_id)
        ON DELETE SET NULL,

    CONSTRAINT fk_breakup_modified_by
        FOREIGN KEY (breakup_modified_by)
        REFERENCES crm_employee (employee_id)
        ON DELETE SET NULL
);

CREATE TABLE crm_customerorder_attachments (
  customerorder_attachment_id SERIAL PRIMARY KEY,
  customerorder_id INT NOT NULL,
  customerorder_file_name VARCHAR(255) NOT NULL,
  customerorder_file_path VARCHAR(500) NOT NULL,
  customerorder_file_type VARCHAR(100),
  customerorder_file_size BIGINT,
  customerorder_uploaded_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  customerorder_uploaded_by BIGINT,
  CONSTRAINT crm_customerorder_attachments_ibfk_1 FOREIGN KEY (customerorder_id) REFERENCES crm_customerorder (customerorder_id) ON DELETE CASCADE,
  CONSTRAINT crm_customerorder_attachments_ibfk_2 FOREIGN KEY (customerorder_uploaded_by) REFERENCES crm_employee (employee_id)
);

CREATE INDEX idx_customerorder_attachments_customerorder_id ON crm_customerorder_attachments (customerorder_id);
CREATE INDEX idx_order_uploaded_by ON crm_customerorder_attachments (customerorder_uploaded_by);

CREATE TABLE crm_customerorder_review_technical (
  review_technical_id BIGSERIAL PRIMARY KEY,
  review_technical_customerorder_id BIGINT NOT NULL,
  review_technical_created_by INT NOT NULL,
  review_technical_created_on TIMESTAMP NOT NULL,
  customer_order_received_and_logged_for_technical_review TEXT,
  originating_department_identified TEXT,
  receiving_department_assigned TEXT,
  reference_document_receipt_date_recorded TEXT,
  final_confirmation_date_captured TEXT,
  technical_target_completion_date_defined TEXT,
  technical_hod_assigned_for_review TEXT,
  technical_hod_approval_date_recorded TEXT,
  marketing_remarks_provided TEXT,
  marketing_hod_involvement_confirmed TEXT,
  order_forwarded_date_recorded TEXT,
  hod_remarks_captured TEXT,
  final_approver_identified TEXT,
  final_approval_date_recorded TEXT,
  final_approval_remarks_captured TEXT,
  approval_status_updated_in_system TEXT,
  technical_review_number_generated TEXT,
  technical_hod_remarks_documented TEXT,
  technical_review_running_number_updated TEXT
);

CREATE TABLE crm_customerorder_review_commercial (
  review_commercial_id BIGSERIAL PRIMARY KEY,
  review_commercial_customerorder_id BIGINT NOT NULL,
  review_commercial_created_by INT NOT NULL,
  review_commercial_created_on TIMESTAMP NOT NULL,
  basic_price_structure_reviewed_and_confirmed TEXT,
  basic_price_supporting_details_documented TEXT,
  customs_and_statutory_duties_terms_clarified TEXT,
  duty_related_documentation_completed TEXT,
  taxes_and_gst_implications_confirmed TEXT,
  tax_calculation_and_details_documented TEXT,
  insurance_coverage_requirements_finalised TEXT,
  insurance_coverage_details_documented TEXT,
  pf_epf_requirements_reviewed_and_agreed TEXT,
  pf_epf_details_documented TEXT,
  dispatch_and_logistics_plan_confirmed TEXT,
  dispatch_instructions_documented TEXT,
  payment_terms_agreed_with_customer TEXT,
  payment_term_details_documented TEXT,
  delivery_schedule_confirmed_commercially TEXT,
  delivery_schedule_details_documented TEXT,
  warranty_terms_finalised TEXT,
  warranty_details_documented TEXT,
  bank_guarantee_requirements_reviewed TEXT,
  bank_guarantee_type_agreed TEXT,
  bank_guarantee_details_documented TEXT,
  penalty_ld_clauses_reviewed TEXT,
  penalty_ld_details_documented TEXT,
  road_permit_requirements_addressed TEXT,
  statutory_compliance_obligations_clarified TEXT,
  statutory_compliance_details_documented TEXT,
  additional_customer_requirements_captured TEXT,
  additional_requirement_details_documented TEXT,
  route_logistics_details_confirmed TEXT,
  special_tolerance_requirements_reviewed TEXT,
  special_tolerance_details_documented TEXT,
  customer_drawings_reviewed TEXT,
  customer_drawing_details_documented TEXT,
  test_frequency_requirements_reviewed TEXT,
  test_frequency_details_documented TEXT,
  special_test_requirements_reviewed TEXT,
  special_test_details_documented TEXT,
  other_technical_commercial_requirements_reviewed TEXT,
  other_technical_commercial_details_documented TEXT,
  feasibility_of_specifications_confirmed TEXT,
  feasibility_of_delivery_schedule_confirmed TEXT,
  commercial_review_technical_remarks_addressed TEXT,
  new_technology_risk_assessed TEXT,
  additional_intended_requirements_captured TEXT,
  commercial_review_stage_1_completed TEXT,
  commercial_review_stage_2_completed TEXT,
  commercial_review_stage_3_completed TEXT,
  commercial_review_stage_4_completed TEXT,
  commercial_review_stage_5_completed TEXT,
  post_delivery_commercial_activities_defined TEXT
);

CREATE TABLE crm_customerorder_reviews (
  review_id BIGSERIAL PRIMARY KEY,
  customerorder_id INT NOT NULL,
  review_type review_type_enum NOT NULL,
  review_status review_status_enum DEFAULT 'pending',
  review_remarks TEXT,
  review_submitted_by BIGINT,
  review_submitted_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT crm_customerorder_reviews_ibfk_1 FOREIGN KEY (customerorder_id) REFERENCES crm_customerorder (customerorder_id) ON DELETE CASCADE,
  CONSTRAINT crm_customerorder_reviews_ibfk_2 FOREIGN KEY (review_submitted_by) REFERENCES crm_employee (employee_id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX unique_review ON crm_customerorder_reviews (customerorder_id, review_type);
CREATE INDEX idx_customerorder ON crm_customerorder_reviews (customerorder_id);
CREATE INDEX idx_review_type ON crm_customerorder_reviews (review_type);
CREATE INDEX idx_status ON crm_customerorder_reviews (review_status);
CREATE INDEX idx_reviewer ON crm_customerorder_reviews (review_submitted_by);



-- Weekly Tasks Schema for CRM
-- This table stores employee weekly visit/task schedules

-- Create ENUM type for task status
DO $$ BEGIN
    CREATE TYPE weekly_task_status_enum AS ENUM ('scheduled', 'visited', 'not_visited', 'rescheduled');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create weekly tasks table
CREATE TABLE IF NOT EXISTS crm_weekly_tasks (
  task_id BIGSERIAL PRIMARY KEY,
  employee_id BIGINT NOT NULL,
  customer_id INT,
  task_date DATE NOT NULL,
  task_start_time TIME,
  task_end_time TIME,
  task_title VARCHAR(255) NOT NULL,
  task_description TEXT,
  task_location VARCHAR(500),
  task_customer_name VARCHAR(255),
  task_status weekly_task_status_enum DEFAULT 'scheduled',
  task_rescheduled_to DATE,
  task_remarks TEXT,
  task_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  task_modified_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  task_created_by BIGINT,
  task_modified_by BIGINT,
  task_reminder_sent BOOLEAN DEFAULT FALSE,
  task_reminder_sent_on TIMESTAMP DEFAULT NULL,
  CONSTRAINT crm_weekly_tasks_ibfk_1 FOREIGN KEY (employee_id) REFERENCES crm_employee (employee_id) ON DELETE CASCADE,
  CONSTRAINT crm_weekly_tasks_ibfk_2 FOREIGN KEY (customer_id) REFERENCES crm_customer (customer_id) ON DELETE SET NULL,
  CONSTRAINT crm_weekly_tasks_ibfk_3 FOREIGN KEY (task_created_by) REFERENCES crm_employee (employee_id),
  CONSTRAINT crm_weekly_tasks_ibfk_4 FOREIGN KEY (task_modified_by) REFERENCES crm_employee (employee_id)
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_weekly_tasks_employee ON crm_weekly_tasks (employee_id);
CREATE INDEX IF NOT EXISTS idx_weekly_tasks_date ON crm_weekly_tasks (task_date);
CREATE INDEX IF NOT EXISTS idx_weekly_tasks_status ON crm_weekly_tasks (task_status);
CREATE INDEX IF NOT EXISTS idx_weekly_tasks_employee_date ON crm_weekly_tasks (employee_id, task_date);
CREATE INDEX IF NOT EXISTS idx_weekly_tasks_customer ON crm_weekly_tasks (customer_id);
CREATE INDEX IF NOT EXISTS idx_weekly_tasks_reminder_sent ON crm_weekly_tasks (task_reminder_sent, task_date);

-- Create trigger for updating modified_on timestamp
CREATE OR REPLACE FUNCTION update_weekly_task_modified_on()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.task_modified_on = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_weekly_task_modified_on ON crm_weekly_tasks;
CREATE TRIGGER update_weekly_task_modified_on
  BEFORE UPDATE ON crm_weekly_tasks
  FOR EACH ROW
  EXECUTE FUNCTION update_weekly_task_modified_on();

-- Create a function to automatically update task status to 'not_visited' for past dates
-- This can be run as a scheduled job or triggered periodically
CREATE OR REPLACE FUNCTION update_past_scheduled_tasks()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE crm_weekly_tasks 
    SET task_status = 'not_visited', 
        task_modified_on = CURRENT_TIMESTAMP
    WHERE task_date < CURRENT_DATE 
      AND task_status = 'scheduled';
END;
$$;

-- Create ENUM type for invoice status (if not exists)
DO $$ BEGIN
    CREATE TYPE invoice_status_enum AS ENUM ('pending', 'paid', 'overdue', 'cancelled');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create crm_invoice table (without foreign keys first)
CREATE TABLE IF NOT EXISTS crm_invoice (
  invoice_id BIGSERIAL PRIMARY KEY,
  customerorder_id INT NOT NULL,
  enquiry_id BIGINT,
  proposal_id INT,
  organization_id INT,
  customer_id INT,
  branch_id INT,
  invoice_num VARCHAR(50) NOT NULL,
  invoice_date DATE NOT NULL,
  invoice_due_date DATE NOT NULL,
  invoice_subtotal DECIMAL(15,2) DEFAULT 0.00,
  invoice_total_gst DECIMAL(15,2) DEFAULT 0.00,
  invoice_grand_total DECIMAL(15,2) DEFAULT 0.00,
  invoice_status VARCHAR(50) DEFAULT 'pending',
  invoice_notes TEXT,
  invoice_payment_mode TEXT,
  invoice_payment_terms TEXT,
  invoice_customer_pan VARCHAR(20),
  invoice_kind_attention VARCHAR(255),
  invoice_gst_certificate_text TEXT,
  invoice_terms_and_conditions TEXT,
  invoice_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  invoice_modified_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  invoice_created_by BIGINT,
  invoice_modified_by BIGINT
);

-- Add foreign key constraints (only if referenced tables exist)
DO $$ 
BEGIN
  -- Check and add foreign key to crm_customerorder
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'crm_customerorder') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_invoice_ibfk_1' AND table_name = 'crm_invoice'
    ) THEN
      ALTER TABLE crm_invoice 
      ADD CONSTRAINT crm_invoice_ibfk_1 
      FOREIGN KEY (customerorder_id) REFERENCES crm_customerorder (customerorder_id) ON DELETE RESTRICT;
    END IF;
  END IF;

  -- Check and add foreign key to crm_enquiry
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'crm_enquiry') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_invoice_ibfk_2' AND table_name = 'crm_invoice'
    ) THEN
      ALTER TABLE crm_invoice 
      ADD CONSTRAINT crm_invoice_ibfk_2 
      FOREIGN KEY (enquiry_id) REFERENCES crm_enquiry (enquiry_id) ON DELETE SET NULL;
    END IF;
  END IF;

  -- Check and add foreign key to crm_proposals
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'crm_proposals') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_invoice_ibfk_3' AND table_name = 'crm_invoice'
    ) THEN
      ALTER TABLE crm_invoice 
      ADD CONSTRAINT crm_invoice_ibfk_3 
      FOREIGN KEY (proposal_id) REFERENCES crm_proposals (proposal_id) ON DELETE SET NULL;
    END IF;
  END IF;

  -- Check and add foreign key to crm_organization_info
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'crm_organization_info') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_invoice_ibfk_4' AND table_name = 'crm_invoice'
    ) THEN
      ALTER TABLE crm_invoice 
      ADD CONSTRAINT crm_invoice_ibfk_4 
      FOREIGN KEY (organization_id) REFERENCES crm_organization_info (organization_id) ON DELETE SET NULL;
    END IF;
  END IF;

  -- Check and add foreign key to crm_customer
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'crm_customer') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_invoice_ibfk_5' AND table_name = 'crm_invoice'
    ) THEN
      ALTER TABLE crm_invoice 
      ADD CONSTRAINT crm_invoice_ibfk_5 
      FOREIGN KEY (customer_id) REFERENCES crm_customer (customer_id) ON DELETE SET NULL;
    END IF;
  END IF;

  -- Check and add foreign key to crm_branch
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'crm_branch') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_invoice_ibfk_6' AND table_name = 'crm_invoice'
    ) THEN
      ALTER TABLE crm_invoice 
      ADD CONSTRAINT crm_invoice_ibfk_6 
      FOREIGN KEY (branch_id) REFERENCES crm_branch (branch_id) ON DELETE SET NULL;
    END IF;
  END IF;

  -- Check and add foreign key to crm_employee (created_by)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'crm_employee') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_invoice_ibfk_7' AND table_name = 'crm_invoice'
    ) THEN
      ALTER TABLE crm_invoice 
      ADD CONSTRAINT crm_invoice_ibfk_7 
      FOREIGN KEY (invoice_created_by) REFERENCES crm_employee (employee_id);
    END IF;

    -- Check and add foreign key to crm_employee (modified_by)
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_invoice_ibfk_8' AND table_name = 'crm_invoice'
    ) THEN
      ALTER TABLE crm_invoice 
      ADD CONSTRAINT crm_invoice_ibfk_8 
      FOREIGN KEY (invoice_modified_by) REFERENCES crm_employee (employee_id);
    END IF;
  END IF;
END $$;

-- Create unique index on invoice_num
CREATE UNIQUE INDEX IF NOT EXISTS invoice_num_unique ON crm_invoice (invoice_num);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_invoice_customerorder ON crm_invoice (customerorder_id);
CREATE INDEX IF NOT EXISTS idx_invoice_enquiry ON crm_invoice (enquiry_id);
CREATE INDEX IF NOT EXISTS idx_invoice_proposal ON crm_invoice (proposal_id);
CREATE INDEX IF NOT EXISTS idx_invoice_customer ON crm_invoice (customer_id);
CREATE INDEX IF NOT EXISTS idx_invoice_organization ON crm_invoice (organization_id);
CREATE INDEX IF NOT EXISTS idx_invoice_branch ON crm_invoice (branch_id);
CREATE INDEX IF NOT EXISTS idx_invoice_status ON crm_invoice (invoice_status);
CREATE INDEX IF NOT EXISTS idx_invoice_date ON crm_invoice (invoice_date);
CREATE INDEX IF NOT EXISTS idx_invoice_due_date ON crm_invoice (invoice_due_date);
CREATE INDEX IF NOT EXISTS idx_invoice_created_on ON crm_invoice (invoice_created_on);
CREATE INDEX IF NOT EXISTS idx_invoice_num ON crm_invoice (invoice_num);

-- Create trigger for updating modified_on timestamp
CREATE OR REPLACE FUNCTION update_invoice_modified_on()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.invoice_modified_on = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_invoice_modified_on ON crm_invoice;
CREATE TRIGGER update_invoice_modified_on
  BEFORE UPDATE ON crm_invoice
  FOR EACH ROW
  EXECUTE FUNCTION update_invoice_modified_on();

-- Create crm_invoice_products table (without foreign keys first)
CREATE TABLE IF NOT EXISTS crm_invoice_products (
  invoice_product_id BIGSERIAL PRIMARY KEY,
  invoice_id BIGINT NOT NULL,
  product_id INT NOT NULL,
  invoice_product_qty DECIMAL(10,2) NOT NULL DEFAULT 1.00,
  invoice_unit_price DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  invoice_subtotal DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  invoice_gst_rate DECIMAL(4,2) DEFAULT 18.00,
  invoice_gst_amount DECIMAL(15,2) DEFAULT 0.00,
  invoice_total_price DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  invoice_product_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  invoice_product_updated_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add foreign key constraints for invoice_products (only if referenced tables exist)
DO $$ 
BEGIN
  -- Add foreign key to crm_invoice (this table should exist since we just created it)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'crm_invoice_products_ibfk_1' AND table_name = 'crm_invoice_products'
  ) THEN
    ALTER TABLE crm_invoice_products 
    ADD CONSTRAINT crm_invoice_products_ibfk_1 
    FOREIGN KEY (invoice_id) REFERENCES crm_invoice (invoice_id) ON DELETE CASCADE;
  END IF;

  -- Check and add foreign key to crm_product
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'crm_product') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_invoice_products_ibfk_2' AND table_name = 'crm_invoice_products'
    ) THEN
      ALTER TABLE crm_invoice_products 
      ADD CONSTRAINT crm_invoice_products_ibfk_2 
      FOREIGN KEY (product_id) REFERENCES crm_product (product_id) ON DELETE RESTRICT;
    END IF;
  END IF;
END $$;

-- Create indexes for invoice_products table
CREATE INDEX IF NOT EXISTS idx_invoice_products_invoice_id ON crm_invoice_products (invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_products_product_id ON crm_invoice_products (product_id);

-- Create trigger for updating invoice_products updated_on timestamp
CREATE OR REPLACE FUNCTION update_invoice_product_updated_on()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.invoice_product_updated_on = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_invoice_product_updated_on ON crm_invoice_products;
CREATE TRIGGER update_invoice_product_updated_on
  BEFORE UPDATE ON crm_invoice_products
  FOR EACH ROW
  EXECUTE FUNCTION update_invoice_product_updated_on();


-- Create crm_bbc table for BBC (Bank Balance Confirmation) payments
CREATE TABLE IF NOT EXISTS crm_bbc (
  bbc_payment_id BIGSERIAL PRIMARY KEY,
  invoice_id BIGINT NOT NULL,
  customer_id INT NOT NULL,
  bbc_payment_amount DECIMAL(15,2) NOT NULL,
  bbc_payment_date DATE NOT NULL,
  bbc_payment_method VARCHAR(50),
  bbc_payment_notes TEXT,
  -- Online payment fields
  bbc_transaction_id VARCHAR(255),
  bbc_reference_number VARCHAR(255),
  -- Cheque fields
  bbc_cheque_number VARCHAR(100),
  bbc_cheque_date DATE,
  -- DD fields
  bbc_dd_number VARCHAR(100),
  bbc_dd_date DATE,
  -- Bank name (used for cheque, RTGS, NEFT, DD)
  bbc_bank_name VARCHAR(255),
  -- Invoice amount tracking fields
  bbc_total_amount DECIMAL(15,2),
  bbc_already_paid_amount DECIMAL(15,2) DEFAULT 0.00,
  bbc_pending_amount DECIMAL(15,2),
  bbc_payment_created_by BIGINT,
  bbc_payment_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  bbc_payment_modified_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  bbc_payment_modified_by BIGINT
);

-- Add foreign key constraints
DO $$ 
BEGIN
  -- Check and add foreign key to crm_invoice
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'crm_invoice') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_bbc_ibfk_1' AND table_name = 'crm_bbc'
    ) THEN
      ALTER TABLE crm_bbc 
      ADD CONSTRAINT crm_bbc_ibfk_1 
      FOREIGN KEY (invoice_id) REFERENCES crm_invoice (invoice_id) ON DELETE RESTRICT;
    END IF;
  END IF;

  -- Check and add foreign key to crm_customer
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'crm_customer') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_bbc_ibfk_2' AND table_name = 'crm_bbc'
    ) THEN
      ALTER TABLE crm_bbc 
      ADD CONSTRAINT crm_bbc_ibfk_2 
      FOREIGN KEY (customer_id) REFERENCES crm_customer (customer_id) ON DELETE RESTRICT;
    END IF;
  END IF;

  -- Check and add foreign key to crm_employee (created_by)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'crm_employee') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_bbc_ibfk_3' AND table_name = 'crm_bbc'
    ) THEN
      ALTER TABLE crm_bbc 
      ADD CONSTRAINT crm_bbc_ibfk_3 
      FOREIGN KEY (bbc_payment_created_by) REFERENCES crm_employee (employee_id);
    END IF;

    -- Check and add foreign key to crm_employee (modified_by)
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_bbc_ibfk_4' AND table_name = 'crm_bbc'
    ) THEN
      ALTER TABLE crm_bbc 
      ADD CONSTRAINT crm_bbc_ibfk_4 
      FOREIGN KEY (bbc_payment_modified_by) REFERENCES crm_employee (employee_id);
    END IF;
  END IF;
END $$;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_bbc_invoice_id ON crm_bbc (invoice_id);
CREATE INDEX IF NOT EXISTS idx_bbc_customer_id ON crm_bbc (customer_id);
CREATE INDEX IF NOT EXISTS idx_bbc_payment_date ON crm_bbc (bbc_payment_date);
CREATE INDEX IF NOT EXISTS idx_bbc_created_on ON crm_bbc (bbc_payment_created_on);
CREATE INDEX IF NOT EXISTS idx_bbc_payment_method ON crm_bbc (bbc_payment_method);

-- Create trigger for updating modified_on timestamp
CREATE OR REPLACE FUNCTION update_bbc_modified_on()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.bbc_payment_modified_on = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_bbc_modified_on ON crm_bbc;
CREATE TRIGGER update_bbc_modified_on
  BEFORE UPDATE ON crm_bbc
  FOR EACH ROW
  EXECUTE FUNCTION update_bbc_modified_on();

-- If table already exists, add new columns
DO $$ 
BEGIN
  -- Add payment_method column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_payment_method'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_payment_method VARCHAR(50);
  END IF;

  -- Add transaction_id column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_transaction_id'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_transaction_id VARCHAR(255);
  END IF;

  -- Add reference_number column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_reference_number'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_reference_number VARCHAR(255);
  END IF;

  -- Add cheque_number column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_cheque_number'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_cheque_number VARCHAR(100);
  END IF;

  -- Add cheque_date column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_cheque_date'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_cheque_date DATE;
  END IF;

  -- Add dd_number column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_dd_number'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_dd_number VARCHAR(100);
  END IF;

  -- Add dd_date column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_dd_date'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_dd_date DATE;
  END IF;

  -- Add bank_name column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_bank_name'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_bank_name VARCHAR(255);
  END IF;

  -- Add total_amount column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_total_amount'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_total_amount DECIMAL(15,2);
  END IF;

  -- Add already_paid_amount column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_already_paid_amount'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_already_paid_amount DECIMAL(15,2) DEFAULT 0.00;
  END IF;

  -- Add pending_amount column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_pending_amount'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_pending_amount DECIMAL(15,2);
  END IF;

  -- Add index for payment_method if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE tablename = 'crm_bbc' AND indexname = 'idx_bbc_payment_method'
  ) THEN
    CREATE INDEX idx_bbc_payment_method ON crm_bbc (bbc_payment_method);
  END IF;
END $$;

-- Initialize existing payment records with invoice amounts
DO $$
BEGIN
  -- Update existing records to populate total_amount, already_paid_amount, and pending_amount
  UPDATE crm_bbc bbc
  SET 
    bbc_total_amount = COALESCE(
      (SELECT invoice_grand_total 
       FROM crm_invoice 
       WHERE invoice_id = bbc.invoice_id), 
      bbc.bbc_total_amount
    ),
    bbc_already_paid_amount = COALESCE(
      (SELECT SUM(bbc2.bbc_payment_amount) 
       FROM crm_bbc bbc2 
       WHERE bbc2.invoice_id = bbc.invoice_id 
         AND bbc2.bbc_payment_created_on <= bbc.bbc_payment_created_on), 
      0.00
    ),
    bbc_pending_amount = COALESCE(
      (SELECT invoice_grand_total 
       FROM crm_invoice 
       WHERE invoice_id = bbc.invoice_id), 
      0.00
    ) - COALESCE(
      (SELECT SUM(bbc2.bbc_payment_amount) 
       FROM crm_bbc bbc2 
       WHERE bbc2.invoice_id = bbc.invoice_id 
         AND bbc2.bbc_payment_created_on <= bbc.bbc_payment_created_on), 
      0.00
    )
  WHERE bbc_total_amount IS NULL 
     OR bbc_already_paid_amount IS NULL 
     OR bbc_pending_amount IS NULL;
END $$;
