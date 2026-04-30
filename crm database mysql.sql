create database crm;
use crm;
CREATE TABLE `crm_employee` (
  `employee_id` bigint NOT NULL AUTO_INCREMENT,
  `department_id` bigint DEFAULT NULL,
  `employee_number` varchar(255) DEFAULT NULL,
  `employee_first_name` varchar(255) DEFAULT NULL,
  `employee_last_name` varchar(255) DEFAULT NULL,
  `employee_short_name` varchar(255) DEFAULT NULL,
  `employee_email` varchar(255) DEFAULT NULL,
  `employee_dob` date DEFAULT NULL,
  `employee_contact_number` varchar(10) DEFAULT NULL,
  `employee_designation` varchar(255) DEFAULT NULL,
  `employee_reporting_to` varchar(255) DEFAULT NULL,
  `employee_digital_signature` varchar(255) DEFAULT NULL,
  `employee_date_of_reliving` date DEFAULT NULL,
  `employee_photo` varchar(255) DEFAULT NULL,
  `employee_password` varchar(255) NOT NULL COMMENT 'Hashed password for login',
  `employee_created_on` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `employee_modified_on` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`employee_id`),
  UNIQUE KEY `employee_number` (`employee_number`),
  UNIQUE KEY `employee_short_name` (`employee_short_name`),
  UNIQUE KEY `employee_email` (`employee_email`),
  UNIQUE KEY `employee_contact_number` (`employee_contact_number`),
  KEY `department_id` (`department_id`),
  CONSTRAINT `crm_employee_ibfk_1` FOREIGN KEY (`department_id`) REFERENCES `crm_department` (`department_id`)
) ENGINE=InnoDB AUTO_INCREMENT=20 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `crm_branch` (
  `branch_id` int NOT NULL AUTO_INCREMENT,
  `branch_short_name` varchar(255) NOT NULL,
  `branch_address_line1` varchar(255) DEFAULT NULL,
  `branch_address_line2` varchar(255) DEFAULT NULL,
  `branch_city` varchar(100) DEFAULT NULL,
  `branch_state` varchar(100) DEFAULT NULL,
  `branch_postal_code` varchar(20) DEFAULT NULL,
  `branch_country` varchar(100) DEFAULT NULL,
  `branch_phone` varchar(50) DEFAULT NULL,
  `branch_email` varchar(100) DEFAULT NULL,
  `branch_gst_number` varchar(50) DEFAULT NULL,
  `branch_created_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `branch_modified_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `branch_created_by` bigint DEFAULT NULL,
  `branch_modified_by` bigint DEFAULT NULL,
  PRIMARY KEY (`branch_id`),
  KEY `branch_created_by` (`branch_created_by`),
  KEY `branch_modified_by` (`branch_modified_by`),
  CONSTRAINT `crm_branch_ibfk_1` FOREIGN KEY (`branch_created_by`) REFERENCES `crm_employee` (`employee_id`),
  CONSTRAINT `crm_branch_ibfk_2` FOREIGN KEY (`branch_modified_by`) REFERENCES `crm_employee` (`employee_id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `crm_organization_info` (
  `organization_id` int NOT NULL AUTO_INCREMENT,
  `organization_company_name` varchar(255) NOT NULL,
  `branch_id` int DEFAULT NULL,
  `organization_created_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `organization_modified_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `organization_created_by` bigint DEFAULT NULL,
  `organization_modified_by` bigint DEFAULT NULL,
  PRIMARY KEY (`organization_id`),
  KEY `branch_id` (`branch_id`),
  KEY `organization_created_by` (`organization_created_by`),
  KEY `organization_modified_by` (`organization_modified_by`),
  CONSTRAINT `crm_organization_info_ibfk_1` FOREIGN KEY (`branch_id`) REFERENCES `crm_branch` (`branch_id`),
  CONSTRAINT `crm_organization_info_ibfk_2` FOREIGN KEY (`organization_created_by`) REFERENCES `crm_employee` (`employee_id`),
  CONSTRAINT `crm_organization_info_ibfk_3` FOREIGN KEY (`organization_modified_by`) REFERENCES `crm_employee` (`employee_id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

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
							
    'TSPL-HYD',                   -- branch_name
    '12-1-2/3, 1st Floor, 2nd Floor, Srinivasa Colony, Opp. PMR Convention',         -- branch_address_line1
    'Bandlaguda Main Road, Nagole',      -- branch_address_line2
    'Hyderabad',                      -- branch_city
    'Telangana',                      -- branch_state
    '500068',                         -- branch_postal_code
    'India',                          -- branch_country
    '040-24228229',                 -- branch_phone
    'sales@techfluent.in',    -- branch_email
    '36AAGCT1031P1Z6',                -- gst_number
    null,                                -- branch_created_by (employee_id)
    null                                -- branch_modified_by (employee_id)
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
							
    'TSPL-BLR',                   -- branch_name
    'G-419, 4th Floor, Gamma Block',                    -- branch_address_line1
    'Sigma Soft Tech Park, Whitefield Road, Varthur Hobli',             -- branch_address_line2
    'Bangalore',                      -- branch_city
    'Karnataka',                      -- branch_state
    '560066',                         -- branch_postal_code
    'India',                          -- branch_country
    '040-24228229',                 -- branch_phone
    'sales@techfluent.in',    -- branch_email
    '29AAGCT1031P1Z1',                -- gst_number
    null,                                -- branch_created_by (employee_id)
    null                                -- branch_modified_by (employee_id)
);

CREATE TABLE `crm_customer` (
  `customer_id` int NOT NULL AUTO_INCREMENT,
  `customer_name` varchar(255) NOT NULL,
  `customer_short_name` varchar(50) DEFAULT NULL,
  `customer_contact_person` varchar(255) DEFAULT NULL,
  `customer_address` text,
  `customer_mail_id` varchar(255) DEFAULT NULL,
  `customer_contact_number` varchar(20) DEFAULT NULL,
  `customer_gst_num` varchar(30) DEFAULT NULL,
  `customer_country` varchar(100) DEFAULT NULL,
  `customer_active` tinyint(1) DEFAULT '1',
  `customer_type` enum('PB','BQ','A') DEFAULT NULL,
  `customer_department` enum('EEE','ECE','CSE','MECH') DEFAULT NULL,
  `customer_created_by` varchar(100) DEFAULT NULL,
  `customer_modified_by` varchar(100) DEFAULT NULL,
  `customer_created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `customer_modified_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`customer_id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `crm_notifications` (
  `notification_id` bigint NOT NULL AUTO_INCREMENT,
  `employee_id` bigint NOT NULL,
  `notification_type` varchar(50) DEFAULT 'general',
  `notification_title` varchar(255) NOT NULL,
  `notification_message` text,
  `notification_link_url` varchar(500) DEFAULT NULL,
  `notification_created_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `notification_read_on` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`notification_id`),
  KEY `idx_notifications_employee` (`employee_id`),
  KEY `idx_notifications_unread` (`employee_id`,`notification_read_on`),
  CONSTRAINT `crm_notifications_ibfk_1` FOREIGN KEY (`employee_id`) REFERENCES `crm_employee` (`employee_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `crm_employee_settings` (
  `employee_id` bigint NOT NULL,
  `notification_email` tinyint(1) DEFAULT '1',
  `notification_push` tinyint(1) DEFAULT '1',
  `settings_theme` enum('light','dark','system') DEFAULT 'system',
  `settings_timezone` varchar(100) DEFAULT 'UTC',
  `settings_language` varchar(20) DEFAULT 'en',
  `notify_on_enquiry_assign` tinyint(1) DEFAULT '1',
  `notify_on_fsn_status` tinyint(1) DEFAULT '1',
  `settings_created_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `settings_modified_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`employee_id`),
  CONSTRAINT `crm_employee_settings_ibfk_1` FOREIGN KEY (`employee_id`) REFERENCES `crm_employee` (`employee_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `crm_password_reset_codes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `employee_id` int NOT NULL,
  `verification_code` varchar(6) NOT NULL,
  `expires_at` datetime NOT NULL,
  `used` tinyint(1) DEFAULT '0',
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_employee_code` (`employee_id`,`verification_code`),
  KEY `idx_expires` (`expires_at`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `crm_product` (
  `product_id` int NOT NULL AUTO_INCREMENT,
  `product_name` varchar(255) NOT NULL,
  `product_code` varchar(100) NOT NULL,
  `product_short_name` varchar(100) DEFAULT NULL,
  `product_type` varchar(100) NOT NULL,
  `product_model_number` varchar(100) DEFAULT NULL,
  `product_description` text,
  `product_uom` varchar(50) DEFAULT NULL,
  `product_created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `product_updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`product_id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE `crm_enquiry` (
  `enquiry_id` bigint NOT NULL AUTO_INCREMENT,
  `enquiry_number` varchar(50) NOT NULL,
  `enquiry_name` varchar(255) NOT NULL,
  `enquiry_contact_name` varchar(255) DEFAULT NULL,
  `enquiry_type` varchar(50) DEFAULT NULL,
  `enquiry_source` varchar(100) DEFAULT NULL,
  `enquiry_assigned_to` bigint DEFAULT NULL,
  `enquiry_branch_id` int DEFAULT NULL,
  `enquiry_campaign_source` varchar(255) DEFAULT NULL,
  `enquiry_weighted_revenue` decimal(15,2) DEFAULT NULL,
  `enquiry_organization_name` varchar(255) DEFAULT NULL,
  `enquiry_customer_id` int DEFAULT NULL,
  `enquiry_customer_name` varchar(255) DEFAULT NULL,
  `enquiry_amount` decimal(15,2) DEFAULT NULL,
  `enquiry_expected_close_date` date DEFAULT NULL,
  `enquiry_close_date` date DEFAULT NULL,
  `enquiry_next_step` varchar(255) DEFAULT NULL,
  `enquiry_sales_stage` varchar(100) DEFAULT NULL,
  `enquiry_probability` int DEFAULT NULL,
  `enquiry_description` text,
  `enquiry_comments` text,
  `enquiry_technical_demo_required` enum('Required','Not Required') DEFAULT 'Not Required',
  `enquiry_security_deposit_required` tinyint(1) DEFAULT '0' COMMENT '1 = Yes, 0 = No',
  `enquiry_security_deposit_amount` decimal(15,2) DEFAULT NULL,
  `enquiry_tender_fee_required` tinyint(1) DEFAULT '0' COMMENT '1 = Yes, 0 = No',
  `enquiry_tender_fee_amount` decimal(15,2) DEFAULT NULL,
  `enquiry_created_on` datetime DEFAULT CURRENT_TIMESTAMP,
  `enquiry_created_by` bigint DEFAULT NULL,
  `enquiry_modified_on` datetime DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `enquiry_modified_by` bigint DEFAULT NULL,
  PRIMARY KEY (`enquiry_id`),
  KEY `enquiry_assigned_to` (`enquiry_assigned_to`),
  KEY `enquiry_branch_id` (`enquiry_branch_id`),
  KEY `enquiry_created_by` (`enquiry_created_by`),
  KEY `enquiry_modified_by` (`enquiry_modified_by`),
  KEY `idx_enquiry_customer` (`enquiry_customer_id`),
  CONSTRAINT `crm_enquiry_ibfk_1` FOREIGN KEY (`enquiry_assigned_to`) REFERENCES `crm_employee` (`employee_id`),
  CONSTRAINT `crm_enquiry_ibfk_2` FOREIGN KEY (`enquiry_branch_id`) REFERENCES `crm_branch` (`branch_id`),
  CONSTRAINT `crm_enquiry_ibfk_3` FOREIGN KEY (`enquiry_created_by`) REFERENCES `crm_employee` (`employee_id`),
  CONSTRAINT `crm_enquiry_ibfk_4` FOREIGN KEY (`enquiry_modified_by`) REFERENCES `crm_employee` (`employee_id`),
  CONSTRAINT `fk_enquiry_customer` FOREIGN KEY (`enquiry_customer_id`) REFERENCES `crm_customer` (`customer_id`)
) ENGINE=InnoDB AUTO_INCREMENT=35 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DELIMITER $$

CREATE TRIGGER tr_auto_generate_enquiry_number
BEFORE INSERT ON crm_enquiry
FOR EACH ROW
BEGIN
    DECLARE next_seq INT DEFAULT 1;
    DECLARE current_year INT;

    -- Get current year from NEW.enquiry_created_on or NOW()
    SET current_year = YEAR(COALESCE(NEW.enquiry_created_on, NOW()));

    -- Get max sequence for the current year
    SELECT COALESCE(
                MAX(
                    CAST(
                        SUBSTRING_INDEX(
                            SUBSTRING_INDEX(enquiry_number, '-', 1),
                        'E', -1) AS UNSIGNED)
                ), 0
           ) + 1
    INTO next_seq
    FROM crm_enquiry
    WHERE YEAR(enquiry_created_on) = current_year
      AND enquiry_number LIKE CONCAT('E%', '-', current_year);

    -- Construct the enquiry number
    SET NEW.enquiry_number = CONCAT('E', next_seq, '-', current_year);
END$$

DELIMITER ;


CREATE TABLE `crm_enquiry_product` (
  `enquiry_product_id` bigint NOT NULL AUTO_INCREMENT,
  `enquiry_id` bigint NOT NULL,
  `product_id` int NOT NULL,
  `customer_description` text,
  `enquiry_product_quantity` int NOT NULL DEFAULT '1',
  `enquiry_product_price` decimal(10,2) NOT NULL DEFAULT '0.00',
  `enquiry_product_created_on` datetime DEFAULT CURRENT_TIMESTAMP,
  `enquiry_product_modified_on` datetime DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`enquiry_product_id`),
  KEY `enquiry_id` (`enquiry_id`),
  KEY `product_id` (`product_id`),
  CONSTRAINT `crm_enquiry_product_ibfk_1` FOREIGN KEY (`enquiry_id`) REFERENCES `crm_enquiry` (`enquiry_id`) ON DELETE CASCADE,
  CONSTRAINT `crm_enquiry_product_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `crm_product` (`product_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=35 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `crm_enquiry_attachment` (
  `enquiry_attachment_id` bigint NOT NULL AUTO_INCREMENT,
  `enquiry_id` bigint NOT NULL,
  `enquiry_attachment_file_name` varchar(255) DEFAULT NULL,
  `enquiry_attachment_file_path` varchar(512) DEFAULT NULL,
  `enquiry_attachment_uploaded_on` datetime DEFAULT CURRENT_TIMESTAMP,
  `enquiry_attachment_uploaded_by` bigint DEFAULT NULL,
  PRIMARY KEY (`enquiry_attachment_id`),
  KEY `enquiry_id` (`enquiry_id`),
  KEY `enquiry_attachment_uploaded_by` (`enquiry_attachment_uploaded_by`),
  CONSTRAINT `crm_enquiry_attachment_ibfk_1` FOREIGN KEY (`enquiry_id`) REFERENCES `crm_enquiry` (`enquiry_id`) ON DELETE CASCADE,
  CONSTRAINT `crm_enquiry_attachment_ibfk_2` FOREIGN KEY (`enquiry_attachment_uploaded_by`) REFERENCES `crm_employee` (`employee_id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `crm_enquiry_comment` (
  `enquiry_comment_id` bigint NOT NULL AUTO_INCREMENT,
  `enquiry_id` bigint NOT NULL,
  `enquiry_comment_text` text NOT NULL,
  `enquiry_comment_commented_on` datetime DEFAULT CURRENT_TIMESTAMP,
  `enquiry_comment_commented_by` bigint DEFAULT NULL,
  PRIMARY KEY (`enquiry_comment_id`),
  KEY `enquiry_id` (`enquiry_id`),
  KEY `enquiry_comment_commented_by` (`enquiry_comment_commented_by`),
  CONSTRAINT `crm_enquiry_comment_ibfk_1` FOREIGN KEY (`enquiry_id`) REFERENCES `crm_enquiry` (`enquiry_id`) ON DELETE CASCADE,
  CONSTRAINT `crm_enquiry_comment_ibfk_2` FOREIGN KEY (`enquiry_comment_commented_by`) REFERENCES `crm_employee` (`employee_id`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE `crm_status` (
  `status_id` bigint NOT NULL AUTO_INCREMENT,
  `status_enquiry_id` bigint NOT NULL,
  `status_remarks` text COLLATE utf8mb4_unicode_ci,
  `status_updated_date` date NOT NULL,
  `status_updated_time` time NOT NULL,
  `status_user_id` bigint DEFAULT NULL,
  PRIMARY KEY (`status_id`),
  KEY `idx_status_enquiry_id` (`status_enquiry_id`),
  KEY `idx_status_updated_date` (`status_updated_date`),
  KEY `idx_status_user_id` (`status_user_id`),
  KEY `idx_status_remarks` (`status_remarks`(255)),
  CONSTRAINT `crm_status_ibfk_1` FOREIGN KEY (`status_enquiry_id`) REFERENCES `crm_enquiry` (`enquiry_id`) ON DELETE CASCADE,
  CONSTRAINT `crm_status_ibfk_2` FOREIGN KEY (`status_user_id`) REFERENCES `crm_employee` (`employee_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Tracks sales stage updates and status changes for enquiries';

CREATE TABLE `crm_fsn` (
  `fsn_id` int NOT NULL AUTO_INCREMENT,
  `enquiry_id` bigint NOT NULL,
  `enquiry_date` date DEFAULT NULL,
  `fsn_num` varchar(50) NOT NULL,
  `fsn_date` date NOT NULL,
  `fsn_organization_name` varchar(255) DEFAULT NULL,
  `fsn_contact_name` varchar(255) DEFAULT NULL,
  `fsn_target_date` date DEFAULT NULL,
  `fsn_required_delivery_schedules` text,
  `fsn_test_procedures` text,
  `fsn_payment_terms` text,
  `fsn_delivery_schedules` text,
  `fsn_statutory_remarks` text,
  `fsn_other_info` text,
  `fsn_flag_status` int DEFAULT NULL,
  `fsn_branch_id` int DEFAULT NULL,
  `fsn_created_on` datetime DEFAULT CURRENT_TIMESTAMP,
  `fsn_modified_on` datetime DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `fsn_created_by` bigint DEFAULT NULL,
  `fsn_modified_by` bigint DEFAULT NULL,
  `fsn_technical_required` tinyint NOT NULL DEFAULT '0',
  PRIMARY KEY (`fsn_id`),
  UNIQUE KEY `fsn_num` (`fsn_num`),
  KEY `fsn_created_by` (`fsn_created_by`),
  KEY `fsn_modified_by` (`fsn_modified_by`),
  KEY `idx_enquiry_id` (`enquiry_id`),
  KEY `idx_fsn_num` (`fsn_num`),
  KEY `idx_fsn_branch_id` (`fsn_branch_id`),
  CONSTRAINT `crm_fsn_ibfk_1` FOREIGN KEY (`enquiry_id`) REFERENCES `crm_enquiry` (`enquiry_id`),
  CONSTRAINT `crm_fsn_ibfk_2` FOREIGN KEY (`fsn_branch_id`) REFERENCES `crm_branch` (`branch_id`),
  CONSTRAINT `crm_fsn_ibfk_3` FOREIGN KEY (`fsn_created_by`) REFERENCES `crm_employee` (`employee_id`),
  CONSTRAINT `crm_fsn_ibfk_4` FOREIGN KEY (`fsn_modified_by`) REFERENCES `crm_employee` (`employee_id`)
) ENGINE=InnoDB AUTO_INCREMENT=69 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `crm_fsn_product` (
  `fsn_product_id` int NOT NULL AUTO_INCREMENT,
  `fsn_id` int NOT NULL,
  `product_id` int NOT NULL,
  `fsn_product_qty` int NOT NULL DEFAULT '0',
  `fsn_product_feasibility` enum('feasible','feasible_with_deviations','regretted') DEFAULT 'feasible',
  `fsn_product_bom_cost` decimal(15,2) DEFAULT '0.00',
  `fsn_product_comments` text,
  `fsn_technical_comments` text,
  `fsn_hod_comment` text,
  `fsn_status` enum('draft','submitted to technical','assign employee','feasibility analysis','waiting for Tech Approval','technical approved','waiting for approval','approved','rejected') DEFAULT 'draft',
  `fsn_product_flag_status` int DEFAULT NULL,
  `fsn_department_id` bigint DEFAULT NULL,
  `fsn_product_assign_to` bigint DEFAULT NULL,
  `fsn_product_created_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `fsn_product_modified_on` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  `fsn_product_modified_by` bigint DEFAULT NULL,
  `fsn_proposal_price` decimal(10,2) DEFAULT NULL,
  `fsn_proposal_price_comments` text,
  PRIMARY KEY (`fsn_product_id`),
  KEY `idx_fsn_id` (`fsn_id`),
  KEY `idx_product_id` (`product_id`),
  KEY `idx_fsn_department_id` (`fsn_department_id`),
  KEY `idx_fsn_product_assign_to` (`fsn_product_assign_to`),
  KEY `idx_fsn_product_modified_by` (`fsn_product_modified_by`),
  CONSTRAINT `crm_fsn_product_ibfk_1` FOREIGN KEY (`fsn_id`) REFERENCES `crm_fsn` (`fsn_id`) ON DELETE CASCADE,
  CONSTRAINT `crm_fsn_product_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `crm_product` (`product_id`) ON DELETE CASCADE,
  CONSTRAINT `crm_fsn_product_ibfk_3` FOREIGN KEY (`fsn_department_id`) REFERENCES `crm_department` (`department_id`),
  CONSTRAINT `crm_fsn_product_ibfk_4` FOREIGN KEY (`fsn_product_assign_to`) REFERENCES `crm_employee` (`employee_id`),
  CONSTRAINT `fk_fsn_product_modified_by` FOREIGN KEY (`fsn_product_modified_by`) REFERENCES `crm_employee` (`employee_id`)
) ENGINE=InnoDB AUTO_INCREMENT=115 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `crm_fsn_attachment` (
  `fsn_attachment_id` int NOT NULL AUTO_INCREMENT,
  `fsn_id` int NOT NULL,
  `fsn_product_id` int DEFAULT NULL,
  `fsn_attachment_file_name` varchar(255) NOT NULL,
  `fsn_attachment_file_size` bigint DEFAULT NULL,
  `fsn_attachment_file_type` varchar(100) DEFAULT NULL,
  `fsn_attachment_file_url` varchar(500) DEFAULT NULL,
  `fsn_attachment_file_path` varchar(500) DEFAULT NULL,
  `fsn_attachment_uploaded_by` int DEFAULT NULL,
  `fsn_attachment_uploaded_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`fsn_attachment_id`),
  KEY `idx_fsn_id` (`fsn_id`),
  KEY `idx_fsn_product_id` (`fsn_product_id`),
  CONSTRAINT `crm_fsn_attachment_ibfk_1` FOREIGN KEY (`fsn_id`) REFERENCES `crm_fsn` (`fsn_id`) ON DELETE CASCADE,
  CONSTRAINT `crm_fsn_attachment_ibfk_2` FOREIGN KEY (`fsn_product_id`) REFERENCES `crm_fsn_product` (`fsn_product_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE `crm_proposals` (
  `proposal_id` int NOT NULL AUTO_INCREMENT,
  `enquiry_id` bigint NOT NULL,
  `organization_id` int DEFAULT NULL,
  `proposal_customer_id` int DEFAULT NULL,
  `proposal_branch_id` int DEFAULT NULL,
  `proposal_num` varchar(50) NOT NULL,
  `proposal_date` date DEFAULT NULL,
  `proposal_validity_date` date DEFAULT NULL,
  `proposal_organization_name` varchar(255) DEFAULT NULL,
  `proposal_contact_name` varchar(255) DEFAULT NULL,
  `proposal_delivery_terms` text,
  `proposal_payment_terms` text,
  `proposal_remarks` text,
  `proposal_total_value` decimal(15,2) DEFAULT '0.00',
  `proposal_subtotal` decimal(15,2) DEFAULT '0.00',
  `proposal_tax_rate` decimal(4,2) DEFAULT '0.00',
  `proposal_tax_amount` decimal(15,2) DEFAULT '0.00',
  `proposal_grand_total` decimal(15,2) DEFAULT '0.00',
  `proposal_validity_period` varchar(100) DEFAULT NULL,
  `proposal_validity_of_quotation` text,
  `proposal_rights` text,
  `proposal_licensing` text,
  `proposal_order_cancellation` text,
  `proposal_techfluent_support` text,
  `proposal_payment_mode` text,
  `proposal_installation` varchar(255) DEFAULT NULL,
  `proposal_warranty` varchar(255) DEFAULT NULL,
  `proposal_cancellation_policy` text,
  `proposal_status` enum('draft','sent','accepted','rejected','expired') DEFAULT 'draft',
  `proposal_sent_to_customer` tinyint(1) DEFAULT '0',
  `proposal_sent_at` timestamp NULL DEFAULT NULL,
  `proposal_created_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `proposal_modified_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `proposal_created_by` bigint DEFAULT NULL,
  `proposal_modified_by` bigint DEFAULT NULL,
  `proposal_authority` varchar(255) DEFAULT NULL,
  `proposal_salutation` enum('Sir','Madam') DEFAULT NULL,
  PRIMARY KEY (`proposal_id`),
  UNIQUE KEY `proposal_num` (`proposal_num`),
  KEY `proposal_created_by` (`proposal_created_by`),
  KEY `proposal_modified_by` (`proposal_modified_by`),
  KEY `idx_proposal_num` (`proposal_num`),
  KEY `idx_enquiry_id` (`enquiry_id`),
  KEY `idx_organization_id` (`organization_id`),
  KEY `idx_proposal_customer_id` (`proposal_customer_id`),
  KEY `idx_proposal_branch_id` (`proposal_branch_id`),
  KEY `idx_status` (`proposal_status`),
  KEY `idx_proposal_created_on` (`proposal_created_on`),
  KEY `idx_proposal_grand_total` (`proposal_grand_total`),
  KEY `idx_proposal_tax_rate` (`proposal_tax_rate`),
  CONSTRAINT `crm_proposals_ibfk_1` FOREIGN KEY (`enquiry_id`) REFERENCES `crm_enquiry` (`enquiry_id`) ON DELETE CASCADE,
  CONSTRAINT `crm_proposals_ibfk_2` FOREIGN KEY (`organization_id`) REFERENCES `crm_organization_info` (`organization_id`) ON DELETE SET NULL,
  CONSTRAINT `crm_proposals_ibfk_3` FOREIGN KEY (`proposal_customer_id`) REFERENCES `crm_customer` (`customer_id`) ON DELETE SET NULL,
  CONSTRAINT `crm_proposals_ibfk_4` FOREIGN KEY (`proposal_branch_id`) REFERENCES `crm_branch` (`branch_id`) ON DELETE SET NULL,
  CONSTRAINT `crm_proposals_ibfk_5` FOREIGN KEY (`proposal_created_by`) REFERENCES `crm_employee` (`employee_id`),
  CONSTRAINT `crm_proposals_ibfk_6` FOREIGN KEY (`proposal_modified_by`) REFERENCES `crm_employee` (`employee_id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `crm_proposal_products` (
  `proposal_product_id` int NOT NULL AUTO_INCREMENT,
  `proposal_id` int NOT NULL,
  `product_id` int NOT NULL,
  `proposal_product_qty` decimal(10,2) NOT NULL DEFAULT '1.00',
  `proposal_unit_price` decimal(15,2) NOT NULL DEFAULT '0.00',
  `proposal_subtotal` decimal(15,2) NOT NULL DEFAULT '0.00',
  `proposal_gst_rate` decimal(4,2) DEFAULT '18.00',
  `proposal_gst_amount` decimal(15,2) DEFAULT '0.00',
  `proposal_total_price` decimal(15,2) NOT NULL DEFAULT '0.00',
  `proposal_delivery_time` varchar(255) DEFAULT NULL,
  `proposal_extra_information` text,
  `proposal_comments` text,
  `proposal_created_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `proposal_updated_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`proposal_product_id`),
  KEY `idx_proposal_id` (`proposal_id`),
  KEY `idx_product_id` (`product_id`),
  KEY `idx_proposal_gst_rate` (`proposal_gst_rate`),
  CONSTRAINT `crm_proposal_products_ibfk_1` FOREIGN KEY (`proposal_id`) REFERENCES `crm_proposals` (`proposal_id`) ON DELETE CASCADE,
  CONSTRAINT `crm_proposal_products_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `crm_product` (`product_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `crm_proposal_attachments` (
  `proposal_attachment_id` int NOT NULL AUTO_INCREMENT,
  `proposal_id` int NOT NULL,
  `proposal_file_name` varchar(255) NOT NULL,
  `proposal_file_path` varchar(500) NOT NULL,
  `proposal_file_type` varchar(100) DEFAULT NULL,
  `proposal_file_size` bigint DEFAULT NULL,
  `proposal_uploaded_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `proposal_uploaded_by` bigint DEFAULT NULL,
  PRIMARY KEY (`proposal_attachment_id`),
  KEY `idx_proposal_id` (`proposal_id`),
  KEY `idx_proposal_uploaded_by` (`proposal_uploaded_by`),
  CONSTRAINT `crm_proposal_attachments_ibfk_1` FOREIGN KEY (`proposal_id`) REFERENCES `crm_proposals` (`proposal_id`) ON DELETE CASCADE,
  CONSTRAINT `crm_proposal_attachments_ibfk_2` FOREIGN KEY (`proposal_uploaded_by`) REFERENCES `crm_employee` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE `crm_customerorder` (
  `customerorder_id` int NOT NULL AUTO_INCREMENT,
  `proposal_id` int NOT NULL,
  `enquiry_id` bigint DEFAULT NULL,
  `organization_id` int DEFAULT NULL,
  `customer_id` int DEFAULT NULL,
  `branch_id` int DEFAULT NULL,
  `customerorder_num` varchar(50) NOT NULL,
  `customerorder_date` date NOT NULL,
  `customerorder_expected_delivery_date` date DEFAULT NULL,
  `customerorder_billing_address_line1` varchar(255) DEFAULT NULL,
  `customerorder_billing_address_line2` varchar(255) DEFAULT NULL,
  `customerorder_billing_city` varchar(100) DEFAULT NULL,
  `customerorder_billing_state` varchar(100) DEFAULT NULL,
  `customerorder_billing_postal_code` varchar(20) DEFAULT NULL,
  `customerorder_billing_country` varchar(100) DEFAULT 'India',
  `customerorder_shipping_address_line1` varchar(255) DEFAULT NULL,
  `customerorder_shipping_address_line2` varchar(255) DEFAULT NULL,
  `customerorder_shipping_city` varchar(100) DEFAULT NULL,
  `customerorder_shipping_state` varchar(100) DEFAULT NULL,
  `customerorder_shipping_postal_code` varchar(20) DEFAULT NULL,
  `customerorder_shipping_country` varchar(100) DEFAULT 'India',
  `customerorder_shipping_same_as_billing` tinyint(1) DEFAULT '1',
  `customerorder_subtotal` decimal(15,2) DEFAULT '0.00',
  `customerorder_total_gst` decimal(15,2) DEFAULT '0.00',
  `customerorder_grand_total` decimal(15,2) DEFAULT '0.00',
  `customerorder_delivery_terms` text,
  `customerorder_payment_terms` text,
  `customerorder_acceptance_terms` text,
  `customerorder_acceptance_deadline` date DEFAULT NULL,
  `customerorder_delivery_schedule` text,
  `customerorder_delivery_milestones` text,
  `customerorder_place_of_delivery` varchar(500) DEFAULT NULL,
  `customerorder_delivery_location_details` text,
  `customerorder_ld_applicable` tinyint(1) DEFAULT '0',
  `customerorder_ld_percentage` decimal(5,2) DEFAULT NULL,
  `customerorder_ld_max_amount` decimal(15,2) DEFAULT NULL,
  `customerorder_ld_terms` text,
  `customerorder_mode_of_dispatch` varchar(255) DEFAULT NULL,
  `customerorder_dispatch_details` text,
  `customerorder_taxes_duties` text,
  `customerorder_tax_compliance_terms` text,
  `customerorder_inspection_terms` text,
  `customerorder_acceptance_criteria` text,
  `customerorder_inspection_location` varchar(255) DEFAULT NULL,
  `customerorder_rejection_terms` text,
  `customerorder_rejection_timeframe` varchar(100) DEFAULT NULL,
  `customerorder_replacement_terms` text,
  `customerorder_warranty_period` varchar(100) DEFAULT NULL,
  `customerorder_warranty_terms` text,
  `customerorder_guarantee_terms` text,
  `customerorder_warranty_start_date` date DEFAULT NULL,
  `customerorder_performance_security_required` tinyint(1) DEFAULT '0',
  `customerorder_performance_security_type` varchar(100) DEFAULT NULL,
  `customerorder_performance_security_percentage` decimal(5,2) DEFAULT NULL,
  `customerorder_performance_security_amount` decimal(15,2) DEFAULT NULL,
  `customerorder_performance_security_terms` text,
  `customerorder_confidentiality_terms` text,
  `customerorder_data_security_terms` text,
  `customerorder_nda_required` tinyint(1) DEFAULT '0',
  `customerorder_technical_specifications` text,
  `customerorder_compliance_standards` text,
  `customerorder_certification_required` text,
  `customerorder_termination_terms` text,
  `customerorder_risk_purchase_clause` text,
  `customerorder_termination_notice_period` varchar(100) DEFAULT NULL,
  `customerorder_arbitration_terms` text,
  `customerorder_jurisdiction` varchar(255) DEFAULT NULL,
  `customerorder_governing_law` varchar(255) DEFAULT NULL,
  `customerorder_force_majeure_terms` text,
  `customerorder_force_majeure_notification_period` varchar(100) DEFAULT NULL,
  `customerorder_packing_requirements` text,
  `customerorder_documentation_requirements` text,
  `customerorder_labeling_requirements` text,
  `customerorder_documents_required` text,
  `customerorder_document_submission_deadline` date DEFAULT NULL,
  `customerorder_document_submission_format` text,
  `customerorder_additional_terms` text,
  `customerorder_special_conditions` text,
  `customerorder_annexures` text,
  `customerorder_status` enum('pending','closed') DEFAULT 'pending',
  `customerorder_created_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `customerorder_modified_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `customerorder_created_by` bigint DEFAULT NULL,
  `customerorder_modified_by` bigint DEFAULT NULL,
  PRIMARY KEY (`customerorder_id`),
  UNIQUE KEY `customerorder_num` (`customerorder_num`),
  KEY `customerorder_created_by` (`customerorder_created_by`),
  KEY `customerorder_modified_by` (`customerorder_modified_by`),
  KEY `idx_order_num` (`customerorder_num`),
  KEY `idx_proposal_id` (`proposal_id`),
  KEY `idx_enquiry_id` (`enquiry_id`),
  KEY `idx_organization_id` (`organization_id`),
  KEY `idx_customer_id` (`customer_id`),
  KEY `idx_branch_id` (`branch_id`),
  KEY `idx_order_status` (`customerorder_status`),
  KEY `idx_order_date` (`customerorder_date`),
  KEY `idx_order_created_on` (`customerorder_created_on`),
  CONSTRAINT `crm_customerorder_ibfk_1` FOREIGN KEY (`proposal_id`) REFERENCES `crm_proposals` (`proposal_id`) ON DELETE RESTRICT,
  CONSTRAINT `crm_customerorder_ibfk_2` FOREIGN KEY (`enquiry_id`) REFERENCES `crm_enquiry` (`enquiry_id`) ON DELETE SET NULL,
  CONSTRAINT `crm_customerorder_ibfk_3` FOREIGN KEY (`organization_id`) REFERENCES `crm_organization_info` (`organization_id`) ON DELETE SET NULL,
  CONSTRAINT `crm_customerorder_ibfk_4` FOREIGN KEY (`customer_id`) REFERENCES `crm_customer` (`customer_id`) ON DELETE SET NULL,
  CONSTRAINT `crm_customerorder_ibfk_5` FOREIGN KEY (`branch_id`) REFERENCES `crm_branch` (`branch_id`) ON DELETE SET NULL,
  CONSTRAINT `crm_customerorder_ibfk_6` FOREIGN KEY (`customerorder_created_by`) REFERENCES `crm_employee` (`employee_id`),
  CONSTRAINT `crm_customerorder_ibfk_7` FOREIGN KEY (`customerorder_modified_by`) REFERENCES `crm_employee` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE `crm_customerorder_products` (
  `customerorder_product_id` int NOT NULL AUTO_INCREMENT,
  `customerorder_id` int NOT NULL,
  `product_id` int NOT NULL,
  `customerorder_product_qty` decimal(10,2) DEFAULT '1.00',
  `customerorder_unit_price` decimal(15,2) DEFAULT '0.00',
  `customerorder_subtotal` decimal(15,2) DEFAULT '0.00',
  `customerorder_gst_rate` decimal(4,2) DEFAULT '18.00',
  `customerorder_gst_amount` decimal(15,2) DEFAULT '0.00',
  `customerorder_total_price` decimal(15,2) DEFAULT '0.00',
  `customerorder_product_delivered_qty` decimal(10,2) DEFAULT '0.00',
  `customerorder_product_status` enum('pending','processing','shipped','delivered') DEFAULT 'pending',
  `customerorder_product_created_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `customerorder_product_updated_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`customerorder_product_id`),
  KEY `idx_customerorder_id` (`customerorder_id`),
  KEY `idx_product_id` (`product_id`),
  CONSTRAINT `crm_customerorder_products_ibfk_1` FOREIGN KEY (`customerorder_id`) REFERENCES `crm_customerorder` (`customerorder_id`) ON DELETE CASCADE,
  CONSTRAINT `crm_customerorder_products_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `crm_product` (`product_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE `crm_customerorder_attachments` (
  `customerorder_attachment_id` int NOT NULL AUTO_INCREMENT,
  `customerorder_id` int NOT NULL,
  `customerorder_file_name` varchar(255) NOT NULL,
  `customerorder_file_path` varchar(500) NOT NULL,
  `customerorder_file_type` varchar(100) DEFAULT NULL,
  `customerorder_file_size` bigint DEFAULT NULL,
  `customerorder_uploaded_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `customerorder_uploaded_by` bigint DEFAULT NULL,
  PRIMARY KEY (`customerorder_attachment_id`),
  KEY `idx_customerorder_id` (`customerorder_id`),
  KEY `idx_order_uploaded_by` (`customerorder_uploaded_by`),
  CONSTRAINT `crm_customerorder_attachments_ibfk_1` FOREIGN KEY (`customerorder_id`) REFERENCES `crm_customerorder` (`customerorder_id`) ON DELETE CASCADE,
  CONSTRAINT `crm_customerorder_attachments_ibfk_2` FOREIGN KEY (`customerorder_uploaded_by`) REFERENCES `crm_employee` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `crm_customerorder_products` (
  `customerorder_product_id` int NOT NULL AUTO_INCREMENT,
  `customerorder_id` int NOT NULL,
  `product_id` int NOT NULL,
  `customerorder_product_qty` decimal(10,2) DEFAULT '1.00',
  `customerorder_unit_price` decimal(15,2) DEFAULT '0.00',
  `customerorder_subtotal` decimal(15,2) DEFAULT '0.00',
  `customerorder_gst_rate` decimal(4,2) DEFAULT '18.00',
  `customerorder_gst_amount` decimal(15,2) DEFAULT '0.00',
  `customerorder_total_price` decimal(15,2) DEFAULT '0.00',
  `customerorder_product_delivered_qty` decimal(10,2) DEFAULT '0.00',
  `customerorder_product_status` enum('pending','processing','shipped','delivered') DEFAULT 'pending',
  `customerorder_product_created_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `customerorder_product_updated_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`customerorder_product_id`),
  KEY `idx_customerorder_id` (`customerorder_id`),
  KEY `idx_product_id` (`product_id`),
  CONSTRAINT `crm_customerorder_products_ibfk_1` FOREIGN KEY (`customerorder_id`) REFERENCES `crm_customerorder` (`customerorder_id`) ON DELETE CASCADE,
  CONSTRAINT `crm_customerorder_products_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `crm_product` (`product_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `crm_customerorder_review_technical` (
  `review_technical_id` bigint NOT NULL AUTO_INCREMENT,
  `review_technical_customerorder_id` bigint NOT NULL,
  `review_technical_created_by` int NOT NULL,
  `review_technical_created_on` datetime NOT NULL,
  `customer_order_received_and_logged_for_technical_review` text,
  `originating_department_identified` text,
  `receiving_department_assigned` text,
  `reference_document_receipt_date_recorded` text,
  `final_confirmation_date_captured` text,
  `technical_target_completion_date_defined` text,
  `technical_hod_assigned_for_review` text,
  `technical_hod_approval_date_recorded` text,
  `marketing_remarks_provided` text,
  `marketing_hod_involvement_confirmed` text,
  `order_forwarded_date_recorded` text,
  `hod_remarks_captured` text,
  `final_approver_identified` text,
  `final_approval_date_recorded` text,
  `final_approval_remarks_captured` text,
  `approval_status_updated_in_system` text,
  `technical_review_number_generated` text,
  `technical_hod_remarks_documented` text,
  `technical_review_running_number_updated` text,
  PRIMARY KEY (`review_technical_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `crm_customerorder_review_commercial` (
  `review_commercial_id` bigint NOT NULL AUTO_INCREMENT,
  `review_commercial_customerorder_id` bigint NOT NULL,
  `review_commercial_created_by` int NOT NULL,
  `review_commercial_created_on` datetime NOT NULL,
  `basic_price_structure_reviewed_and_confirmed` text,
  `basic_price_supporting_details_documented` text,
  `customs_and_statutory_duties_terms_clarified` text,
  `duty_related_documentation_completed` text,
  `taxes_and_gst_implications_confirmed` text,
  `tax_calculation_and_details_documented` text,
  `insurance_coverage_requirements_finalised` text,
  `insurance_coverage_details_documented` text,
  `pf_epf_requirements_reviewed_and_agreed` text,
  `pf_epf_details_documented` text,
  `dispatch_and_logistics_plan_confirmed` text,
  `dispatch_instructions_documented` text,
  `payment_terms_agreed_with_customer` text,
  `payment_term_details_documented` text,
  `delivery_schedule_confirmed_commercially` text,
  `delivery_schedule_details_documented` text,
  `warranty_terms_finalised` text,
  `warranty_details_documented` text,
  `bank_guarantee_requirements_reviewed` text,
  `bank_guarantee_type_agreed` text,
  `bank_guarantee_details_documented` text,
  `penalty_ld_clauses_reviewed` text,
  `penalty_ld_details_documented` text,
  `road_permit_requirements_addressed` text,
  `statutory_compliance_obligations_clarified` text,
  `statutory_compliance_details_documented` text,
  `additional_customer_requirements_captured` text,
  `additional_requirement_details_documented` text,
  `route_logistics_details_confirmed` text,
  `special_tolerance_requirements_reviewed` text,
  `special_tolerance_details_documented` text,
  `customer_drawings_reviewed` text,
  `customer_drawing_details_documented` text,
  `test_frequency_requirements_reviewed` text,
  `test_frequency_details_documented` text,
  `special_test_requirements_reviewed` text,
  `special_test_details_documented` text,
  `other_technical_commercial_requirements_reviewed` text,
  `other_technical_commercial_details_documented` text,
  `feasibility_of_specifications_confirmed` text,
  `feasibility_of_delivery_schedule_confirmed` text,
  `commercial_review_technical_remarks_addressed` text,
  `new_technology_risk_assessed` text,
  `additional_intended_requirements_captured` text,
  `commercial_review_stage_1_completed` text,
  `commercial_review_stage_2_completed` text,
  `commercial_review_stage_3_completed` text,
  `commercial_review_stage_4_completed` text,
  `commercial_review_stage_5_completed` text,
  `post_delivery_commercial_activities_defined` text,
  PRIMARY KEY (`review_commercial_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE `crm_customerorder_reviews` (
  `review_id` bigint NOT NULL AUTO_INCREMENT,
  `customerorder_id` int NOT NULL,
  `review_type` enum('technical','commercial','sales_hod_approval') COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Type of review',
  `review_status` enum('pending','submitted','approved','rejected') COLLATE utf8mb4_unicode_ci DEFAULT 'pending' COMMENT 'Current review status',
  `review_remarks` text COLLATE utf8mb4_unicode_ci COMMENT 'Optional reviewer remarks or feedback',
  `review_submitted_by` bigint DEFAULT NULL COMMENT 'Employee ID who submitted or approved the review',
  `review_submitted_on` timestamp NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'When the review was submitted or updated',
  PRIMARY KEY (`review_id`),
  UNIQUE KEY `unique_review` (`customerorder_id`,`review_type`),
  KEY `idx_customerorder` (`customerorder_id`),
  KEY `idx_review_type` (`review_type`),
  KEY `idx_status` (`review_status`),
  KEY `idx_reviewer` (`review_submitted_by`),
  CONSTRAINT `crm_customerorder_reviews_ibfk_1` FOREIGN KEY (`customerorder_id`) REFERENCES `crm_customerorder` (`customerorder_id`) ON DELETE CASCADE,
  CONSTRAINT `crm_customerorder_reviews_ibfk_2` FOREIGN KEY (`review_submitted_by`) REFERENCES `crm_employee` (`employee_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;