import { Module } from '@nestjs/common';
import { MassMailingController } from './mass-mailing.controller.js';
import { MassMailingService } from './mass-mailing.service.js';
import { HrEmailHarvesterService } from './hr-email-harvester.service.js';
import { EmailVerifierService } from './email-verifier.service.js';
import { IndiaDistrictCrawlerService } from './india-district-crawler.service.js';

@Module({
  controllers: [MassMailingController],
  providers: [EmailVerifierService, HrEmailHarvesterService, IndiaDistrictCrawlerService, MassMailingService],
  exports: [EmailVerifierService, HrEmailHarvesterService, IndiaDistrictCrawlerService, MassMailingService],
})
export class MassMailingModule {}

