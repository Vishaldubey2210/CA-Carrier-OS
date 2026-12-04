import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { MassMailingService } from './mass-mailing.service.js';
import { EmailVerifierService } from './email-verifier.service.js';
import { IndiaDistrictCrawlerService } from './india-district-crawler.service.js';
import {
  SmtpConfigSchema,
  MassMailingCampaignSchema,
  createSuccessResponse,
  ApiResponse,
  SmtpConfigInput,
  SmtpConfigRecord,
  MassMailingCampaignRequest,
  MassMailingCampaignResult,
  MassMailingRecipient,
} from '@ca-career-os/shared';

@Controller('api/v1/mass-mailing')
@UseGuards(JwtAuthGuard)
export class MassMailingController {
  constructor(
    private readonly massMailingService: MassMailingService,
    private readonly emailVerifier?: EmailVerifierService,
    private readonly indiaCrawler?: IndiaDistrictCrawlerService
  ) {}

  @Post('verify-smtp')
  @HttpCode(HttpStatus.OK)
  async verifySmtp(@Body() body: SmtpConfigInput): Promise<ApiResponse<any>> {
    const validated = SmtpConfigSchema.parse(body);
    const result = await this.massMailingService.verifySmtp(validated);
    return createSuccessResponse(result);
  }

  @Post('save-smtp')
  @HttpCode(HttpStatus.OK)
  async saveSmtp(@Body() body: SmtpConfigInput): Promise<ApiResponse<SmtpConfigRecord>> {
    const validated = SmtpConfigSchema.parse(body);
    const record = await this.massMailingService.saveSmtpConfig(validated);
    return createSuccessResponse(record);
  }

  @Get('smtp-status')
  getSmtpStatus(): ApiResponse<SmtpConfigRecord | { configured: false }> {
    const saved = this.massMailingService.getSavedSmtpConfig();
    if (!saved) {
      return createSuccessResponse({ configured: false });
    }
    return createSuccessResponse(saved);
  }

  @Get('targets')
  getTargetFirms(
    @Query('search') search?: string,
    @Query('region') region?: string,
    @Query('city') city?: string,
    @Query('category') category?: string,
    @Query('domain') domain?: string,
    @Query('state') state?: string,
    @Query('district') district?: string,
    @Query('limit') limit?: string
  ): ApiResponse<{ total: number; firms: MassMailingRecipient[] }> {
    const result = this.massMailingService.getTargetFirms({
      search,
      region,
      city,
      category,
      domain,
      state,
      district,
      limit: limit ? parseInt(limit, 10) : 50,
    });
    return createSuccessResponse(result);
  }

  @Get('stats')
  getEmailStats(): ApiResponse<any> {
    return createSuccessResponse(this.massMailingService.getEmailStats());
  }

  @Post('harvest')
  @HttpCode(HttpStatus.OK)
  async triggerHarvest(): Promise<ApiResponse<any>> {
    const result = await this.massMailingService.triggerHarvestNow();
    return createSuccessResponse(result);
  }

  @Post('send')
  @HttpCode(HttpStatus.OK)
  async sendCampaign(@Body() body: MassMailingCampaignRequest): Promise<ApiResponse<MassMailingCampaignResult>> {
    const validated = MassMailingCampaignSchema.parse(body);
    const result = await this.massMailingService.executeCampaign(validated as any);
    return createSuccessResponse(result);
  }

  @Get('quota')
  getQuota(@CurrentUser() user: any, @Query('email') email?: string): ApiResponse<any> {
    return createSuccessResponse(this.massMailingService.getAccountQuota(email || user?.email));
  }

  @Post('student-profile')
  @HttpCode(HttpStatus.OK)
  saveStudentProfile(
    @CurrentUser() user: any,
    @Body()
    body: {
      userEmail?: string;
      accountType: 'STUDENT' | 'PROFESSIONAL';
      universityEmail?: string;
      studentIdCardUrl?: string;
    }
  ): ApiResponse<any> {
    return createSuccessResponse(
      this.massMailingService.updateStudentProfile({
        ...body,
        userEmail: user?.email || body.userEmail || '',
      })
    );
  }

  @Post('bounce-reports')
  @HttpCode(HttpStatus.CREATED)
  submitBounceReport(
    @CurrentUser() user: any,
    @Body()
    body: {
      userEmail?: string;
      failedEmails: string[];
      reason: string;
      screenshotDataUrl?: string;
    }
  ): ApiResponse<any> {
    return createSuccessResponse(
      this.massMailingService.submitBounceReport({
        ...body,
        userEmail: user?.email || body.userEmail || '',
      })
    );
  }

  @Get('bounce-reports')
  listBounceReports(): ApiResponse<any> {
    return createSuccessResponse(this.massMailingService.listBounceReports());
  }

  @Patch('bounce-reports/:id/review')
  @HttpCode(HttpStatus.OK)
  reviewBounceReport(
    @Param('id') id: string,
    @Body() body: { decision: 'APPROVED' | 'REJECTED'; adminNote?: string }
  ): ApiResponse<any> {
    return createSuccessResponse(
      this.massMailingService.reviewBounceReport(id, body.decision, body.adminNote)
    );
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifySingleEmail(@Body() body: { email: string }): Promise<ApiResponse<any>> {
    if (!this.emailVerifier) {
      return createSuccessResponse({ email: body.email, verificationStatus: 'UNVERIFIABLE' });
    }
    return createSuccessResponse(await this.emailVerifier.verifyEmail(body.email));
  }

  @Get('india-geo')
  getIndiaGeoTree(): ApiResponse<any> {
    if (!this.indiaCrawler) {
      return createSuccessResponse({ totalStates: 0, totalDistricts: 0, totalCompanies: 0, states: [] });
    }
    return createSuccessResponse(this.indiaCrawler.getGeoTreeStats());
  }

  @Get('india-companies')
  listIndiaCompanies(
    @Query('state') state?: string,
    @Query('district') district?: string,
    @Query('domain') domain?: string,
    @Query('limit') limit?: string
  ): ApiResponse<any> {
    if (!this.indiaCrawler) {
      return createSuccessResponse({ total: 0, withCareerPage: 0, totalVerifiedEmails: 0, companies: [] });
    }
    return createSuccessResponse(
      this.indiaCrawler.listCompanies({
        state,
        district,
        domain,
        limit: limit ? parseInt(limit, 10) : 100,
      })
    );
  }

  @Post('india-crawl')
  @HttpCode(HttpStatus.OK)
  async triggerIndiaCrawl(@Body() body?: { state?: string; district?: string }): Promise<ApiResponse<any>> {
    if (!this.indiaCrawler) {
      return createSuccessResponse({ discovered: 0, verifiedEmailsAdded: 0 });
    }
    if (body?.state && body?.district) {
      return createSuccessResponse(await this.indiaCrawler.crawlDistrict(body.state, body.district));
    }
    return createSuccessResponse(await this.indiaCrawler.crawlNextDistrictBatch());
  }

  @Post('run-goat-sync')
  @HttpCode(HttpStatus.OK)
  async runGoatSync(): Promise<ApiResponse<any>> {
    const [harvestRes, indiaRes] = await Promise.all([
      this.massMailingService.triggerHarvestNow(),
      this.indiaCrawler ? this.indiaCrawler.crawlNextDistrictBatch() : Promise.resolve(null),
    ]);
    return createSuccessResponse({
      harvester: harvestRes,
      indiaDistrictCrawl: indiaRes,
      emailStats: this.massMailingService.getEmailStats(),
      indiaGeo: this.indiaCrawler ? this.indiaCrawler.getGeoTreeStats() : null,
    });
  }
}
